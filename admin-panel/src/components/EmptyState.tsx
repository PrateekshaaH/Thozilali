import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  message?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'No records found',
  message,
  icon: Icon = Inbox,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div className={`p-12 text-center flex flex-col items-center justify-center space-y-3 ${className}`}>
      <div className="w-14 h-14 rounded-2xl bg-[#F9EBEF] text-[#7A1F3D] border border-[#E8C4D0] flex items-center justify-center shadow-sm">
        <Icon className="w-7 h-7" />
      </div>
      <div className="space-y-1 max-w-sm">
        <h3 className="font-serif font-bold text-lg text-[#1A1412]">{title}</h3>
        {message && <p className="text-xs text-[#6B5D56] leading-relaxed">{message}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-2 text-xs bg-[#7A1F3D] hover:bg-[#5E1730] text-white font-semibold px-4 py-2 rounded-xl shadow-md shadow-[#7A1F3D]/20 transition cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
