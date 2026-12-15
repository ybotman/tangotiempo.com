'use client';
import Card from '@mui/material/Card';
import NextLink from 'next/link';

export default function LinkCard({ href, children, ...props }) {
  return <Card component={NextLink} href={href} {...props}>{children}</Card>;
}
