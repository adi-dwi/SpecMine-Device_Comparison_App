import React from "react";

const PageIntro = ({ title, children }) => (
  <header>
    <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-slate-50 md:text-5xl">{title}</h1>
    {children && <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600 dark:text-slate-400">{children}</p>}
  </header>
);

export default PageIntro;
