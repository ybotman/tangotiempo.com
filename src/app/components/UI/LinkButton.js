'use client';
import Button from '@mui/material/Button';
import NextLink from 'next/link';

// Client wrapper: MUI Button with Next.js Link — safe for use in Server Components (RSC).
// Replaces <Button component={Link}> which is disallowed in Next 16 server components.
export default function LinkButton({ href, children, ...props }) {
  return <Button component={NextLink} href={href} {...props}>{children}</Button>;
}
