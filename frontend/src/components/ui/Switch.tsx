import { forwardRef, InputHTMLAttributes, useId, ChangeEvent } from 'react';
import { clsx } from 'clsx';

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size' | 'onChange'>;

export interface SwitchProps extends InputProps {
  label?: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (checked: boolean) => void;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, label, description, size = 'md', id: providedId, disabled, required, onChange, ...props }, ref) => {
    const generatedId = useId();
    const id = providedId || generatedId;

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
      const checked = event.target.checked;
      onChange?.(checked);
    };

    // Exclude onChange from props to avoid conflict with our handler
    const { onChange: _unused, ...restProps } = props as Record<string, any>;

    const sizeClasses = {
      sm: 'w-8 h-5',
      md: 'w-11 h-6',
      lg: 'w-14 h-7',
    };

    const thumbSizeClasses = {
      sm: 'w-4 h-4',
      md: 'w-5 h-5',
      lg: 'w-6 h-6',
    };

    const thumbTranslateClasses = {
      sm: 'translate-x-4',
      md: 'translate-x-5',
      lg: 'translate-x-7',
    };

    return (
      <div className={clsx('flex items-start gap-3', className)}>
        <div className="relative flex items-center">
          <input
            ref={ref}
            type="checkbox"
            id={id}
            role="switch"
            className="peer sr-only"
            disabled={disabled}
            required={required}
            aria-describedby={description ? `${id}-description` : undefined}
            onChange={handleChange}
            {...restProps}
          />
          <span
            className={clsx(
              'inline-block rounded-full bg-surface-300 transition-colors duration-200',
              'peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-500 peer-focus:ring-offset-2',
              'peer-checked:bg-primary-600',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              'peer-checked:after:translate-x-full',
              sizeClasses[size]
            )}
            aria-hidden="true"
          >
            <span
              className={clsx(
                'inline-block rounded-full bg-white shadow-lg transform transition-transform duration-200',
                'after:content-[""]',
                thumbSizeClasses[size],
                'peer-checked:translate-x-full'
              )}
              aria-hidden="true"
            />
          </span>
        </div>
        {(label || description) && (
          <div className="pt-1">
            {label && (
              <label htmlFor={id} className={clsx('font-medium text-surface-900 cursor-pointer', disabled && 'opacity-50 cursor-not-allowed')}>
                {label}
                {required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
              </label>
            )}
            {description && (
              <p id={`${id}-description`} className="text-sm text-surface-500 mt-0.5">{description}</p>
            )}
          </div>
        )}
      </div>
    );
  }
);

Switch.displayName = 'Switch';