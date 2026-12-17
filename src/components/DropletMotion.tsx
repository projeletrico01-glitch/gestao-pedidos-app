import React from 'react';
import { motion } from 'motion/react';

interface DropletViewProps {
  children: React.ReactNode;
  className?: string;
  origin?: string;
}

export const dropletEase: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const DropletView: React.FC<DropletViewProps> = ({
  children,
  className = ''
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: dropletEase }}
      className={`w-full min-w-0 ${className}`}
    >
      {children}
    </motion.div>
  );
};
