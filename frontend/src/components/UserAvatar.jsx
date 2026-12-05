import { useState } from 'react';

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-xl',
};

export const UserAvatar = ({ user, size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const initials = (user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (user?.avatar && !imgError) {
    return (
      <img
        src={user.avatar}
        alt={user.name || 'User avatar'}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className={`${sizeClass} rounded-full object-cover ring-2 ring-brand-500/20 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-white font-bold flex items-center justify-center shrink-0 shadow-xs ${className}`}
    >
      {initials || 'U'}
    </div>
  );
};

export default UserAvatar;
