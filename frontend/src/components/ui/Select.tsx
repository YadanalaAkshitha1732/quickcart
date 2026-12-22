import { forwardRef, SelectHTMLAttributes, useId } from 'react';
import { clsx } from 'clsx';
import { ChevronDown } from 'lucide-react';

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  error?: string;
  helperText?: string;
  placeholder?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, helperText, placeholder, icon, children, id: providedId, disabled, required, size = 'md', ...props }, ref) => {
    const generatedId = useId();
    const id = providedId || generatedId;
    const errorId = `${id}-error`;
    const helperId = `${id}-helper`;

    const sizeClasses = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-3 py-2.5 text-sm',
      lg: 'px-4 py-3 text-base',
    };

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={id} className="block text-sm font-medium text-surface-700 mb-1.5">
            {label}
            {required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={id}
            className={clsx(
              'w-full rounded-lg border bg-white text-surface-900 placeholder:text-surface-400',
              'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent',
              'disabled:bg-surface-100 disabled:text-surface-500 disabled:cursor-not-allowed',
              'appearance-none pr-10',
              sizeClasses[size],
              error ? 'border-red-500 focus:ring-red-500' : 'border-surface-300 hover:border-surface-400',
              icon && 'pl-10',
              className
            )}
            disabled={disabled}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={clsx(error && errorId, helperText && helperId)}
            {...props}
          >
            {placeholder && <option value="" disabled>{placeholder}</option>}
            {children}
          </select>
          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-surface-400">
            {icon || <ChevronDown className="w-4 h-4" aria-hidden="true" />}
          </div>
        </div>
        {error && (
          <p id={errorId} className="mt-1.5 text-sm text-red-600" role="alert">{error}</p>
        )}
        {helperText && !error && (
          <p id={helperId} className="mt-1.5 text-sm text-surface-500">{helperText}</p>
        )}
      </div>
    );
  }
);

Select.displayName = 'Select';

export interface SelectOptionProps extends Omit<React.OptionHTMLAttributes<HTMLOptionElement>, 'value'> {
  value: string;
  children: React.ReactNode;
}

export const SelectOption = forwardRef<HTMLOptionElement, SelectOptionProps>(
  ({ className, value, children, ...props }, ref) => (
    <option ref={ref} value={value} className={clsx(className)} {...props}>
      {children}
    </option>
  )
);

SelectOption.displayName = 'SelectOption';