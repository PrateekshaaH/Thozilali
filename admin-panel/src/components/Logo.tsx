import React from 'react';

interface LogoProps {
  size?: number;
  className?: string;
}

const Logo: React.FC<LogoProps> = ({ size = 40, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <circle cx="32" cy="32" r="29" fill="#FFFCEF" stroke="#7A1F3D" strokeWidth="3" />
      <g fill="#7A1F3D">
        <rect x="18" y="17" width="28" height="5" />
        <rect x="18" y="17" width="3" height="10" />
        <rect x="43" y="17" width="3" height="10" />
        <rect x="29.5" y="17" width="5" height="31" />
        <rect x="24" y="44" width="16" height="4" />
      </g>
    </svg>
  );
};

export default Logo;
