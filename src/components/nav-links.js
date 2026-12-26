import { IconBook, IconHome, IconShield } from './icons.jsx';

export function getNavLinks(user) {
  if (!user) return [];
  const links = [
    { href: '/dashboard', label: 'Dashboard', icon: IconHome },
    { href: '/topics', label: 'Topics', icon: IconBook },
  ];
  if (user.role === 'ADMIN') {
    links.push({ href: '/admin', label: 'Admin', icon: IconShield });
  }
  return links;
}

export function getBottomLinks(user) {
  if (!user) return [];
  return [
    { href: '/dashboard', label: 'Home', icon: IconHome },
    { href: '/topics', label: 'Topics', icon: IconBook },
    { href: '/admin', label: 'Admin', icon: IconShield, adminOnly: true },
  ].filter((link) => !link.adminOnly || user.role === 'ADMIN');
}
