import React from 'react';

export function ResizablePanel({ children, className }) {
  return (
    <div className={`flex flex-col relative ${className}`}>
      {children}
    </div>
  );
}
