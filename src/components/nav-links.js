import {
  IconBook,
  IconHome,
  IconLayers,
  IconMap,
  IconRefresh,
  IconShield,
  IconTarget,
} from './icons.jsx';

export function getNavLinks(user) {
  if (!user) return [];
  const links = [
    { href: '/dashboard', label: 'Dashboard', icon: IconHome },
    { href: '/tracks', label: 'Tracks', icon: IconLayers },
    { href: '/practice', label: 'Practice', icon: IconRefresh },
    { href: '/topics', label: 'Topics', icon: IconBook },
    { href: '/roadmaps', label: 'Roadmaps', icon: IconMap },
    { href: '/entry-quiz', label: 'Entry quiz', icon: IconTarget },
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
    { href: '/tracks', label: 'Tracks', icon: IconLayers },
    { href: '/practice', label: 'Practice', icon: IconRefresh },
    { href: '/topics', label: 'Topics', icon: IconBook },
    { href: '/roadmaps', label: 'Roadmaps', icon: IconMap },
    { href: '/entry-quiz', label: 'Quiz', icon: IconTarget },
    { href: '/admin', label: 'Admin', icon: IconShield, adminOnly: true },
  ].filter((link) => !link.adminOnly || user.role === 'ADMIN');
}
