const socialLinks = [
  {
    name: "X",
    href: "https://x.com/Yungkai_Max",
    icon: <path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.6 5.6 22H2.4l7.3-8.4L1.8 2h6.5l4.5 6.7L18.9 2Zm-1.1 18h1.7L7.3 3.9H5.5L17.8 20Z" />,
  },
  {
    name: "TikTok",
    href: "https://www.tiktok.com/@prodszcs3hh?_r=1&_t=ZS-9CItVI15BGW",
    icon: <path d="M19.6 6.2a5.6 5.6 0 0 1-3.4-1.1v8.1a6.3 6.3 0 1 1-5.4-6.2v3.4a2.9 2.9 0 1 0 2 2.8V2h3.4c.2 2 1.5 3.6 3.4 4.1v.1Z" />,
  },
  {
    name: "Telegram",
    href: "https://t.me/prodszcs3hh1",
    icon: <path d="m22 3-3.4 18c-.2 1.3-1 1.6-2.1 1l-5.8-4.3-2.8 2.7c-.3.3-.6.6-1.2.6l.4-5.9L17.8 6c.5-.4-.1-.7-.7-.3L5.5 13.1l-5.7-1.8C-1.4 10.9-1.4 10 0 9.5L21 1.4c1-.4 1.9.2 1 1.6Z" />,
  },
  {
    name: "Instagram",
    href: "https://www.instagram.com/ykaizzk?hvrq=MW0zY3Zxb3hjNW1wcg==",
    icon: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="18" cy="6" r=".8" fill="currentColor" stroke="none" />
      </>
    ),
    outlined: true,
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/yungkaizzk",
    icon: <path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2v-2c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.3v3.2h2.8V22h3.4Z" />,
  },
];

export function SocialLinks() {
  return (
    <nav className="social-links" aria-label="Follow yung kai on social media">
      {socialLinks.map(({ name, href, icon, outlined }) => (
        <a
          className="social-link"
          data-social={name.toLowerCase()}
          href={href}
          key={name}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Follow yung kai on ${name}`}
          title={name}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
            fill={outlined ? "none" : "currentColor"}
            stroke={outlined ? "currentColor" : "none"}
            strokeWidth={outlined ? 1.8 : undefined}
            strokeLinecap={outlined ? "round" : undefined}
            strokeLinejoin={outlined ? "round" : undefined}
          >
            {icon}
          </svg>
        </a>
      ))}
    </nav>
  );
}
