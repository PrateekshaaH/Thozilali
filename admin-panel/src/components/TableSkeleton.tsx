import React from 'react';

interface TableSkeletonProps {
  rows?: number;
  cols?: number;
  className?: string;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  rows = 5,
  cols = 5,
  className = '',
}) => {
  return (
    <div className={`w-full overflow-x-auto ${className}`}>
      <table className="w-full text-left text-sm">
        <thead className="bg-[#F5EFE0] border-b border-[#E8DFD3]">
          <tr>
            {Array.from({ length: cols }).map((_, cIndex) => (
              <th key={cIndex} className="px-6 py-4">
                <div className="h-3 bg-[#E8DFD3] animate-pulse rounded-md w-20"></div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E8DFD3]/60 bg-[#FFF8E7]">
          {Array.from({ length: rows }).map((_, rIndex) => (
            <tr key={rIndex} className="animate-pulse">
              {Array.from({ length: cols }).map((_, cIndex) => (
                <td key={cIndex} className="px-6 py-4">
                  <div
                    className={`h-4 bg-[#E8DFD3] rounded-md ${
                      cIndex === 0 ? 'w-32' : cIndex === cols - 1 ? 'w-16 ml-auto' : 'w-24'
                    }`}
                  ></div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default TableSkeleton;
