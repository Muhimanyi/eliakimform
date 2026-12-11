import { Link } from 'react-router-dom';
import { getInitials } from '@/lib/utils';
import type { Instructor } from '@/types';

interface InstructorCardProps {
  instructor: Instructor;
  courseCount?: number;
}

export function InstructorCard({ instructor, courseCount }: InstructorCardProps) {
  return (
    <Link
      to={`/formateur/${instructor.slug}`}
      className="card-hover group p-5 flex flex-col items-center text-center"
    >
      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary-600 to-primary-600/60 text-black flex items-center justify-center text-xl font-bold mb-3 group-hover:scale-105 transition-transform">
        {instructor.photo_url ? (
          <img src={instructor.photo_url} alt={instructor.name} className="w-full h-full rounded-full object-cover" />
        ) : (
          getInitials(instructor.name)
        )}
      </div>
      <h3 className="font-semibold text-white group-hover:text-primary-600 transition-colors">
        {instructor.name}
      </h3>
      <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
        {instructor.specialties.join(' • ')}
      </p>
      {courseCount !== undefined && (
        <p className="text-xs text-neutral-500 mt-2">
          {courseCount} formation{courseCount > 1 ? 's' : ''}
        </p>
      )}
    </Link>
  );
}
