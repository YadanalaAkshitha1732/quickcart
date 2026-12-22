import * as React from 'react';
import { forwardRef, HTMLAttributes, useState, useEffect } from 'react';
import { clsx } from 'clsx';

interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  orientation?: 'horizontal' | 'vertical';
}

export const Tabs = forwardRef<HTMLDivElement, TabsProps>(
  ({ className, defaultValue, value, onChange, orientation = 'horizontal', children, ...props }, ref) => {
    const [activeValue, setActiveValue] = useState(value ?? defaultValue ?? '');

    const handleChange = (newValue: string) => {
      if (value === undefined) {
        setActiveValue(newValue);
      }
      onChange?.(newValue);
    };

    // Sync with controlled value
    useEffect(() => {
      if (value !== undefined) {
        setActiveValue(value);
      }
    }, [value]);

    const contextValue = { activeValue, onChange: handleChange, orientation };

    return (
      <TabsContext.Provider value={contextValue}>
        <div ref={ref} className={clsx('space-y-4', className)} {...props}>
          {children}
        </div>
      </TabsContext.Provider>
    );
  }
);

Tabs.displayName = 'Tabs';

// Context for Tabs
interface TabsContextValue {
  activeValue: string;
  onChange: (value: string) => void;
  orientation: 'horizontal' | 'vertical';
}

const TabsContext = React.createContext<TabsContextValue | null>(null);

function useTabsContext() {
  const context = React.useContext(TabsContext);
  if (!context) {
    throw new Error('Tabs compounds must be used within Tabs');
  }
  return context;
}

// TabList
export const TabList = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => {
    const { orientation } = useTabsContext();

    return (
      <div
        ref={ref}
        role="tablist"
        aria-orientation={orientation}
        className={clsx(
          'flex',
          orientation === 'horizontal' ? 'border-b border-surface-200' : 'flex-col',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TabList.displayName = 'TabList';

// Tab
interface TabProps extends HTMLAttributes<HTMLButtonElement> {
  value: string;
  disabled?: boolean;
}

export const Tab = forwardRef<HTMLButtonElement, TabProps>(
  ({ className, value, disabled, children, ...props }, ref) => {
    const { activeValue, onChange, orientation } = useTabsContext();
    const isActive = activeValue === value;

    const handleClick = () => {
      if (!disabled) {
        onChange(value);
      }
    };

    return (
      <button
        ref={ref}
        role="tab"
        aria-selected={isActive}
        aria-controls={`${value}-panel`}
        id={`${value}-tab`}
        disabled={disabled}
        onClick={handleClick}
        className={clsx(
          'flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors',
          'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          isActive
            ? 'text-primary-600 border-b-2 border-primary-600'
            : 'text-surface-500 hover:text-surface-700 hover:bg-surface-50',
          orientation === 'vertical' && 'w-full justify-start border-b-0 border-r-2',
          isActive && orientation === 'vertical' && 'border-r-primary-600 bg-primary-50',
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Tab.displayName = 'Tab';

// TabPanel
interface TabPanelProps extends HTMLAttributes<HTMLDivElement> {
  value: string;
  forceMount?: boolean;
}

export const TabPanel = forwardRef<HTMLDivElement, TabPanelProps>(
  ({ className, value, forceMount, children, ...props }, ref) => {
    const { activeValue } = useTabsContext();
    const isActive = activeValue === value;

    if (!isActive && !forceMount) {
      return null;
    }

    return (
      <div
        ref={ref}
        role="tabpanel"
        aria-labelledby={`${value}-tab`}
        id={`${value}-panel`}
        hidden={!isActive}
        className={clsx('animate-fade-in', className)}
        {...props}
      >
        {children}
      </div>
    );
  }
);

TabPanel.displayName = 'TabPanel';