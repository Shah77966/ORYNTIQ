'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import Logo from './Logo.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { getBottomLinks, getNavLinks } from './nav-links.js';
import { IconLogOut, IconMenu, IconX } from './icons.jsx';
import styles from './AppShell.module.css';

function initials(name, email) {
  const source = (name || email || '?').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function isActive(pathname, href) {
  if (href === '/dashboard') return pathname === '/dashboard';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function AppShell({ user, children }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const navLinks = getNavLinks(user);
  const bottomLinks = getBottomLinks(user);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function onKeyDown(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const homeHref = user ? '/dashboard' : '/';

  function handleSignOut() {
    signOut({ callbackUrl: '/' });
  }

  return (
    <div className={styles.shell}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      <aside className={styles.sidebar}>
        <div className={styles.sidebarBrand}>
          <Logo href={homeHref} />
        </div>
        {user ? (
          <nav className={styles.nav} aria-label="Main navigation">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={19} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : (
          <div className={styles.guestNote}>
            <p className={styles.guestTitle}>You are viewing a shared page.</p>
            <p className={styles.guestText}>Sign in to track progress and follow roadmaps.</p>
            <Link href="/signin" className="btn btn-primary btn-sm btn-block">
              Sign in
            </Link>
          </div>
        )}

        <div className={styles.sidebarFooter}>
          <ThemeToggle />
          {user ? (
            <div className={styles.userBox}>
              <span className={styles.avatar} aria-hidden="true">
                {initials(user.name, user.email)}
              </span>
              <span className={styles.userMeta}>
                <span className={styles.userName}>{user.name || 'Learner'}</span>
                <span className={styles.userEmail}>{user.email}</span>
              </span>
            </div>
          ) : null}
          {user ? (
            <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={handleSignOut}>
              <IconLogOut size={17} />
              Sign out
            </button>
          ) : null}
        </div>
      </aside>

      <div className={styles.mainWrap}>
        <header className={styles.mobileHeader}>
          <Logo href={homeHref} idSuffix="-mobile" />
          <div className={styles.mobileActions}>
            <ThemeToggle label={false} />
            {user ? (
              <button
                type="button"
                className="btn btn-secondary btn-icon"
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <IconX size={20} /> : <IconMenu size={20} />}
              </button>
            ) : (
              <Link href="/signin" className="btn btn-primary btn-sm">
                Sign in
              </Link>
            )}
          </div>
        </header>

        {menuOpen && user ? (
          <div id="mobile-menu" className={styles.mobileMenu}>
            <nav className={styles.mobileNav} aria-label="Mobile navigation">
              {navLinks.map((link) => {
                const Icon = link.icon;
                const active = isActive(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon size={19} />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className={styles.mobileUser}>
              <span className={styles.userMeta}>
                <span className={styles.userName}>{user.name || 'Learner'}</span>
                <span className={styles.userEmail}>{user.email}</span>
              </span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
                <IconLogOut size={16} />
                Sign out
              </button>
            </div>
          </div>
        ) : null}

        <main id="main" className={styles.main}>
          {children}
        </main>

        {user ? (
          <nav className={styles.bottomNav} aria-label="Primary mobile navigation">
            {bottomLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`${styles.bottomLink} ${active ? styles.bottomLinkActive : ''}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon size={21} />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>
    </div>
  );
}
