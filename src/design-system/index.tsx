import React from 'react';

// ============================================================================
// STITCH DESIGN SYSTEM COMPONENTS (Dark Lounge & Stage Show)
// ============================================================================

export function Card({ 
  children, 
  className = '', 
  glow = false 
}: { 
  children: React.ReactNode; 
  className?: string; 
  glow?: boolean;
}) {
  return (
    <div className={`relative bg-micclub-card border border-micclub-border rounded-xl p-5 shadow-card transition-all ${
      glow ? 'shadow-glow-gold border-micclub-gold/60' : ''
    } ${className}`}>
      {children}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  onClick,
  type = 'button'
}: {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'purple' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
}) {
  const baseStyles = "inline-flex items-center justify-center font-semibold rounded-lg transition-all select-none active:scale-95 disabled:opacity-40 disabled:pointer-events-none";
  
  const sizeStyles = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2.5 text-sm",
    lg: "px-6 py-3.5 text-base font-bold tracking-wide"
  };

  const variantStyles = {
    primary: "gold-gradient-btn text-black shadow-glow-gold",
    secondary: "bg-micclub-card2 text-micclub-text border border-micclub-border hover:border-micclub-gold/50",
    purple: "bg-gradient-to-r from-micclub-purple to-purple-800 text-white shadow-glow-purple",
    danger: "bg-micclub-red/20 text-micclub-red border border-micclub-red/40 hover:bg-micclub-red/30",
    ghost: "bg-transparent text-micclub-text-muted hover:text-white"
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label className="text-xs font-semibold uppercase tracking-wider text-micclub-gold">{label}</label>}
      <input
        {...props}
        className={`bg-micclub-card2 border rounded-lg px-3.5 py-2.5 text-sm text-micclub-text placeholder:text-micclub-text-dim focus:outline-none transition-all ${
          error ? 'border-micclub-red focus:ring-1 focus:ring-micclub-red' : 'border-micclub-border focus:border-micclub-gold focus:ring-1 focus:ring-micclub-gold'
        } ${props.className || ''}`}
      />
      {error && <span className="text-xs text-micclub-red">{error}</span>}
    </div>
  );
}

export function Badge({
  children,
  variant = 'gold',
  className = ''
}: {
  children: React.ReactNode;
  variant?: 'gold' | 'purple' | 'emerald' | 'gray';
  className?: string;
}) {
  const styles = {
    gold: 'bg-micclub-gold/15 text-micclub-gold border-micclub-gold/30',
    purple: 'bg-micclub-purple/15 text-micclub-purple-light border-micclub-purple/30',
    emerald: 'bg-micclub-emerald/15 text-micclub-emerald border-micclub-emerald/30',
    gray: 'bg-white/10 text-micclub-text-muted border-white/10',
  };

  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[variant]} ${className}`}>
      {children}
    </span>
  );
}
