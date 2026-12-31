import React from "react";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="sm:fixed inset-x-0 bottom-0 z-[60] border-t border-slate-200/70 bg-white/70 backdrop-blur-xl supports-[backdrop-filter]:bg-white/60 dark:border-slate-700/70 dark:bg-slate-900/75 dark:supports-[backdrop-filter]:bg-slate-900/60">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-6 text-sm text-slate-600 dark:text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
        <p className="text-center sm:text-left">
          &copy; {new Date().getFullYear()} SpecMine. All rights reserved.
        </p>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 whitespace-nowrap sm:justify-end">
          <Link to="/brands" className="hover:text-slate-900 dark:hover:text-slate-200">Brands</Link>
          <Link to="/guides" className="hover:text-slate-900 dark:hover:text-slate-200">Buying guides</Link>
          <Link to="/specs" className="hover:text-slate-900 dark:hover:text-slate-200">Specs explained</Link>
          <Link to="/about" className="hover:text-slate-900 dark:hover:text-slate-200">Our data</Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
