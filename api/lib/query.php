<?php
/**
 * Moteur de requêtes : lecture, écriture, relations embarquées.
 * Le client envoie une description JSON, jamais du SQL.
 */
declare(strict_types=1);

if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

/** Normalise la liste de colonnes demandée en colonnes simples + relations. */
function query_parse_select(string $table, $nodes): array
{
    $allowed = schema_cols($table);
    $plain = [];
    $rels = [];
    $star = false;

    if (!is_array($nodes) || $nodes === []) {
        $nodes = [['k' => 'col', 'name' => '*']];
    }

    foreach ($nodes as $node) {
        if (!is_array($node)) {
            continue;
        }
        $kind = $node['k'] ?? 'col';
        if ($kind === 'rel') {
            $rels[] = $node;
            continue;
        }
        $name = (string)($node['name'] ?? '');
        if ($name === '*') {
            $star = true;
            continue;
        }
        if ($name === '' || !in_array($name, $allowed, true)) {
            throw new ApiError('Colonne inconnue : ' . $name, 400);
        }
        if (!in_array($name, $plain, true)) {
            $plain[] = $name;
        }
    }

    if ($star) {
        $cols = $allowed;
    } else {
        $cols = $plain;
    }
    $cols = array_values(array_diff($cols, ['password_hash']));

    return [$cols, $rels];
}

/** Construit un fragment WHERE à partir des filtres du client. */
function query_where(string $table, array $filters, ?array $user): array
{
    $parts = [];
    $params = [];
    $allowed = schema_cols($table);

    foreach ($filters as $f) {
        if (!is_array($f)) {
            continue;
        }
        $op = (string)($f['op'] ?? 'eq');
        $col = (string)($f['col'] ?? '');
        $value = $f['value'] ?? null;

        if ($op === 'or') {
            $sub = [];
            foreach ((array)$value as $cond) {
                if (!is_array($cond)) {
                    continue;
                }
                $c = (string)($cond['col'] ?? '');
                if (!in_array($c, $allowed, true)) {
                    throw new ApiError('Colonne inconnue : ' . $c, 400);
                }
                $sub[] = 'LOWER(' . qi($c) . ') LIKE LOWER(?)';
                $params[] = '%' . (string)($cond['value'] ?? '') . '%';
            }
            if ($sub) {
                $parts[] = '(' . implode(' OR ', $sub) . ')';
            }
            continue;
        }

        // Filtre sur une relation : "category.slug"
        if (strpos($col, '.') !== false) {
            [$relName, $field] = explode('.', $col, 2);
            $relations = schema_relations($table);
            if (!isset($relations[$relName])) {
                throw new ApiError('Relation inconnue : ' . $relName, 400);
            }
            $def = $relations[$relName];
            if (!in_array($field, schema_cols($def['table']), true)) {
                throw new ApiError('Colonne inconnue : ' . $field, 400);
            }
            if ($op !== 'eq') {
                throw new ApiError('Filtre de relation non supporté', 400);
            }
            $on = $def['type'] === 'one'
                ? '_r.' . qi($def['foreign']) . ' = ' . qi($table) . '.' . qi($def['local'])
                : '_r.' . qi($def['foreign']) . ' = ' . qi($table) . '.' . qi($def['local']);
            $parts[] = sprintf(
                'EXISTS (SELECT 1 FROM %s _r WHERE %s AND _r.%s = ?)',
                qi($def['table']),
                $on,
                qi($field)
            );
            $params[] = $value;
            continue;
        }

        if ($op === 'not_is') {
            $parts[] = qi($col) . ' IS NOT NULL';
            continue;
        }
        if ($op === 'in') {
            $list = is_array($value) ? $value : [];
            if (!$list) {
                $parts[] = '0 = 1';
                continue;
            }
            if (!in_array($col, $allowed, true)) {
                throw new ApiError('Colonne inconnue : ' . $col, 400);
            }
            $marks = implode(',', array_fill(0, count($list), '?'));
            $parts[] = qi($col) . ' IN (' . $marks . ')';
            foreach ($list as $v) {
                $params[] = $v;
            }
            continue;
        }

        if (!in_array($col, $allowed, true)) {
            throw new ApiError('Colonne inconnue : ' . $col, 400);
        }

        switch ($op) {
            case 'eq':
                if ($value === null) {
                    $parts[] = qi($col) . ' IS NULL';
                } else {
                    $parts[] = qi($col) . ' = ?';
                    $params[] = $value;
                }
                break;
            case 'neq':
                if ($value === null) {
                    $parts[] = qi($col) . ' IS NOT NULL';
                } else {
                    $parts[] = qi($col) . ' <> ?';
                    $params[] = $value;
                }
                break;
            case 'gt':
                $parts[] = qi($col) . ' > ?';
                $params[] = $value;
                break;
            case 'gte':
                $parts[] = qi($col) . ' >= ?';
                $params[] = $value;
                break;
            case 'lt':
                $parts[] = qi($col) . ' < ?';
                $params[] = $value;
                break;
            case 'lte':
                $parts[] = qi($col) . ' <= ?';
                $params[] = $value;
                break;
            case 'like':
                $parts[] = qi($col) . ' LIKE ?';
                $params[] = $value;
                break;
            case 'ilike':
                $parts[] = 'LOWER(' . qi($col) . ') LIKE LOWER(?)';
                $params[] = $value;
                break;
            default:
                throw new ApiError('Filtre inconnu : ' . $op, 400);
        }
    }

    return [$parts, $params];
}

function query_select(string $table, array $req, ?array $user, int $depth = 0): array
{
    if ($depth > 3) {
        throw new ApiError('Relations trop profondes', 400);
    }

    $scope = read_scope($table, $user);
    if (!$scope['ok']) {
        throw new ApiError('Accès refusé', 403);
    }

    [$cols, $rels] = query_parse_select($table, $req['select'] ?? null);

    $parts = [];
    $params = [];
    foreach ($scope['where'] as $w) {
        $parts[] = $w['sql'];
        foreach ($w['params'] as $p) {
            $params[] = $p;
        }
    }
    [$filterParts, $filterParams] = query_where($table, (array)($req['filters'] ?? []), $user);
    foreach ($filterParts as $p) {
        $parts[] = $p;
    }
    foreach ($filterParams as $p) {
        $params[] = $p;
    }

    $whereSql = $parts ? ' WHERE ' . implode(' AND ', $parts) : '';
    $count = null;

    if (!empty($req['count'])) {
        $stmt = db()->prepare('SELECT COUNT(*) AS n FROM ' . qi($table) . $whereSql);
        $stmt->execute($params);
        $count = (int)$stmt->fetchColumn();
        if (!empty($req['head'])) {
            return ['data' => null, 'count' => $count];
        }
    }

    $colSql = $cols ? implode(', ', array_map('qi', $cols)) : '1 AS "_one"';
    $sql = 'SELECT ' . $colSql . ' FROM ' . qi($table) . $whereSql;

    $order = [];
    foreach ((array)($req['order'] ?? []) as $o) {
        if (!is_array($o)) {
            continue;
        }
        $oc = (string)($o['col'] ?? '');
        if (!in_array($oc, schema_cols($table), true)) {
            continue;
        }
        $order[] = qi($oc) . (!empty($o['asc']) ? ' ASC' : ' DESC');
    }
    if ($order) {
        $sql .= ' ORDER BY ' . implode(', ', $order);
    }
    if (!empty($req['limit'])) {
        $sql .= ' LIMIT ' . max(0, min(1000, (int)$req['limit']));
    }

    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    foreach ($rows as $i => $row) {
        $rows[$i] = decode_row($table, $row);
    }

    foreach ($rels as $rel) {
        query_attach($table, $rows, $rel, $user, $depth);
    }

    $out = [];
    foreach ($rows as $row) {
        $out[] = mask_row($table, $row, $user);
    }

    return ['data' => $out, 'count' => $count];
}

/** Ajoute la clé étrangère à un select de relation : elle sert au raccordement. */
function query_with_key(?array $cols, string $key): array
{
    if (!is_array($cols) || $cols === []) {
        return [['k' => 'col', 'name' => '*']];
    }
    foreach ($cols as $col) {
        if (is_array($col) && ($col['k'] ?? 'col') === 'col') {
            $name = (string)($col['name'] ?? '');
            if ($name === '*' || $name === $key) {
                return $cols;
            }
        }
    }
    $cols[] = ['k' => 'col', 'name' => $key];
    return $cols;
}

function query_attach(string $table, array &$rows, array $rel, ?array $user, int $depth): void
{
    if (!$rows) {
        return;
    }
    $name = (string)($rel['name'] ?? '');
    $alias = (string)($rel['alias'] ?? $name);
    $relations = schema_relations($table);
    if (!isset($relations[$name])) {
        foreach ($rows as $i => $row) {
            $rows[$i][$alias] = null;
        }
        return;
    }
    $def = $relations[$name];
    $childReq = [
        'select' => query_with_key($rel['cols'] ?? null, $def['foreign']),
        'filters' => [],
    ];

    if ($def['type'] === 'one') {
        $ids = [];
        foreach ($rows as $row) {
            $v = $row[$def['local']] ?? null;
            if ($v !== null && $v !== '') {
                $ids[(string)$v] = true;
            }
        }
        if (!$ids) {
            foreach ($rows as $i => $row) {
                $rows[$i][$alias] = null;
            }
            return;
        }
        $childReq['filters'][] = [
            'col' => $def['foreign'],
            'op' => 'in',
            'value' => array_keys($ids),
        ];
        try {
            $result = query_select($def['table'], $childReq, $user, $depth + 1);
        } catch (ApiError $e) {
            foreach ($rows as $i => $row) {
                $rows[$i][$alias] = null;
            }
            return;
        }
        $map = [];
        foreach ($result['data'] as $child) {
            $map[(string)$child[$def['foreign']]] = $child;
        }
        foreach ($rows as $i => $row) {
            $v = $row[$def['local']] ?? null;
            $rows[$i][$alias] = ($v !== null && isset($map[(string)$v])) ? $map[(string)$v] : null;
        }
        return;
    }

    $ids = [];
    foreach ($rows as $row) {
        $v = $row[$def['local']] ?? null;
        if ($v !== null && $v !== '') {
            $ids[(string)$v] = true;
        }
    }
    if (!$ids) {
        foreach ($rows as $i => $row) {
            $rows[$i][$alias] = [];
        }
        return;
    }
    $childReq['filters'][] = [
        'col' => $def['foreign'],
        'op' => 'in',
        'value' => array_keys($ids),
    ];
    $childReq['order'] = [['col' => 'position', 'asc' => true]];
    try {
        $result = query_select($def['table'], $childReq, $user, $depth + 1);
    } catch (ApiError $e) {
        foreach ($rows as $i => $row) {
            $rows[$i][$alias] = [];
        }
        return;
    }
    $group = [];
    foreach ($result['data'] as $child) {
        $group[(string)$child[$def['foreign']]][] = $child;
    }
    foreach ($rows as $i => $row) {
        $v = (string)($row[$def['local']] ?? '');
        $rows[$i][$alias] = $group[$v] ?? [];
    }
}

/* ------------------------------------------------------------------ */
/* Écritures                                                           */
/* ------------------------------------------------------------------ */

function query_clean_row(string $table, array $row, ?array $columns, bool $isInsert, ?array $user): array
{
    $clean = [];
    $allowed = schema_cols($table);

    foreach ($row as $key => $value) {
        $col = (string)$key;
        if (!in_array($col, $allowed, true)) {
            continue;
        }
        if (in_array($col, ['id', 'created_at', 'updated_at', 'password_hash', 'role'], true)) {
            continue;
        }
        if ($columns !== null && !in_array($col, $columns, true)) {
            continue;
        }
        $clean[$col] = cast_value($table, $col, $value);
    }

    if ($table === 'reviews' && $user) {
        $clean['user_id'] = $user['id'];
    }
    if ($isInsert) {
        $clean['id'] = uuid4();
        $clean['created_at'] = now_iso();
        if (in_array('updated_at', $allowed, true)) {
            $clean['updated_at'] = now_iso();
        }
    } elseif (in_array('updated_at', $allowed, true)) {
        $clean['updated_at'] = now_iso();
    }
    return $clean;
}

function query_insert(string $table, array $req, ?array $user): array
{
    $scope = write_scope($table, 'insert', $user);
    if (!$scope['ok']) {
        throw new ApiError('Accès refusé', 403);
    }

    $payload = $req['rows'] ?? [$req['row'] ?? []];
    if (!is_array($payload)) {
        throw new ApiError('Données invalides', 400);
    }
    if (isset($payload['id']) || isset($payload['title'])) {
        $payload = [$payload];
    }

    $inserted = [];
    foreach ($payload as $row) {
        if (!is_array($row)) {
            continue;
        }
        $clean = query_clean_row($table, $row, $scope['columns'], true, $user);
        if (!$clean) {
            throw new ApiError('Aucune colonne valide', 400);
        }
        $cols = array_keys($clean);
        $sql = 'INSERT INTO ' . qi($table) . ' (' . implode(', ', array_map('qi', $cols)) . ') VALUES ('
            . implode(', ', array_fill(0, count($cols), '?')) . ')';
        $stmt = db()->prepare($sql);
        try {
            $stmt->execute(array_values($clean));
        } catch (PDOException $e) {
            if (strpos($e->getMessage(), 'UNIQUE') !== false) {
                throw new ApiError('Cette valeur existe déjà (slug ou email en double)', 409);
            }
            throw $e;
        }
        $inserted[] = decode_row($table, $clean);
    }

    return ['data' => $req['single'] ? ($inserted[0] ?? null) : $inserted, 'count' => null];
}

function query_update(string $table, array $req, ?array $user): array
{
    $scope = write_scope($table, 'update', $user);
    if (!$scope['ok']) {
        throw new ApiError('Accès refusé', 403);
    }

    $row = (array)($req['row'] ?? []);
    $clean = query_clean_row($table, $row, $scope['columns'], false, $user);
    if (!$clean) {
        throw new ApiError('Aucune colonne à modifier', 400);
    }

    $filters = array_merge((array)($req['filters'] ?? []), $scope['where']);
    [$parts, $params] = query_where($table, $filters, $user);
    if (!$parts) {
        throw new ApiError('Filtre obligatoire pour une modification', 400);
    }

    $sets = [];
    foreach (array_keys($clean) as $col) {
        $sets[] = qi($col) . ' = ?';
    }
    $sql = 'UPDATE ' . qi($table) . ' SET ' . implode(', ', $sets) . ' WHERE ' . implode(' AND ', $parts);
    $stmt = db()->prepare($sql);
    $stmt->execute(array_merge(array_values($clean), $params));

    return ['data' => null, 'count' => $stmt->rowCount()];
}

function query_delete(string $table, array $req, ?array $user): array
{
    $scope = write_scope($table, 'delete', $user);
    if (!$scope['ok']) {
        throw new ApiError('Accès refusé', 403);
    }

    $filters = array_merge((array)($req['filters'] ?? []), $scope['where']);
    [$parts, $params] = query_where($table, $filters, $user);
    if (!$parts) {
        throw new ApiError('Filtre obligatoire pour une suppression', 400);
    }

    $stmt = db()->prepare('DELETE FROM ' . qi($table) . ' WHERE ' . implode(' AND ', $parts));
    $stmt->execute($params);

    return ['data' => null, 'count' => $stmt->rowCount()];
}

function query_run(array $req, ?array $user): array
{
    $table = (string)($req['table'] ?? '');
    if (!schema_has_table($table)) {
        throw new ApiError('Table inconnue', 400);
    }
    $op = (string)($req['op'] ?? 'select');
    switch ($op) {
        case 'select':
            $res = query_select($table, $req, $user);
            if (($req['single'] ?? null) === 'single' || ($req['single'] ?? null) === 'maybe') {
                $rows = $res['data'] ?? [];
                $res['data'] = $rows ? $rows[0] : null;
            }
            return $res;
        case 'insert':
            return query_insert($table, $req, $user);
        case 'update':
            return query_update($table, $req, $user);
        case 'delete':
            return query_delete($table, $req, $user);
    }
    throw new ApiError('Opération inconnue', 400);
}
