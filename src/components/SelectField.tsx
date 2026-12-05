'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
  compact?: boolean;
}

/**
 * Styled native select wrapper with a crisp, well-padded custom dropdown chevron.
 */
export default function SelectField({
  wrapperClassName = '',
  compact = false,
  className = '',
  children,
  ...props
}: SelectFieldProps) {
  return (
    <div className={`relative ${wrapperClassName}`}>
      <select
        {...props}
        className={`mc-select appearance-none ${className} ${compact ? '!pr-8' : '!pr-10'}`}
      >
        {children}
      </select>
      <ChevronDown
        strokeWidth={2.5}
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[var(--primary)] ${
          compact ? 'right-2 h-3.5 w-3.5' : 'right-3.5 h-4 w-4'
        }`}
      />
    </div>
  );
}
