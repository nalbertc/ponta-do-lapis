import { useEffect } from 'react';

import clsx from 'clsx';
import { BsMoonStars, BsSun } from 'react-icons/bs';
import { useGlobal } from '../contexts/GlobalContext';

export function DarkMode() {
  const { isDarkMode, setIsDarkMode } = useGlobal();

  useEffect(() => {
    localStorage.setItem('theme', JSON.stringify(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode);
  };

  return (

    <label htmlFor="toggle" className="flex items-center cursor-pointer relative">
      <div className="relative">
        <input id="toggle" type="checkbox" className="sr-only" checked={isDarkMode} onChange={toggleDarkMode} />

        {/* Track */}
        <div className="w-[38px] h-5 border border-slate-300 dark:border-slate-600 shadow-inner flex items-center justify-between px-1 rounded-[15px]" />

        {/* Thumb */}
        <div className={clsx("dot absolute w-4 h-4 transition-transform duration-300 top-1/2 -translate-y-1/2 right-[2px] flex items-center justify-center  bg-primary dark:bg-secondary rounded-full text-white", {
          'transform -translate-x-full': isDarkMode
        })}>
          {!isDarkMode ? <BsMoonStars size={10} /> : <BsSun size={10} />}
        </div>
      </div>
    </label>
  );
}
