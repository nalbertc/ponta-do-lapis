import { useEffect, useState } from 'react';

import clsx from 'clsx';

interface InputMoneyProps {
  value: number;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  addonBefore?: string;
  max?: number,
  className?: string
}

const DECIMAL_SIZE = 2;

export const InputMoney = ({ value, max, onChange, className, ...props }: InputMoneyProps) => {
  const [currentValue, setCurrentValue] = useState<string>(`${value}`);

  useEffect(() => {
    const valueString = `${value}`;

    if (!/\D/.test(valueString.replace('.', ''))) {
      setCurrentValue(value.toFixed(DECIMAL_SIZE).toString().replace('.', ','));
    }
  }, [value]);

  const handleOnChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const valueRemoved = event.target.value.replace(',', '');

    const sizeSlice = valueRemoved.length - DECIMAL_SIZE;
    const newValue = [valueRemoved.slice(0, sizeSlice), '.', valueRemoved.slice(sizeSlice)].join(
      '',
    );

    onChange({
      ...event,
      target: {
        ...event.target,
        value: newValue,
      },
    });
  };

  return (
    <div className={clsx('bg-slate-100 dark:bg-backgroundDark h-10 w-full rounded-lg px-4  outline-none border dark:border-[#353751] flex items-center gap-4', {

    }, className)} >
      <span>R$</span>
      <input value={currentValue} onChange={handleOnChange} max={max} {...props} className='bg-slate-100 dark:bg-backgroundDark h-full w-full  outline-none ' />
    </div>
  );
};
