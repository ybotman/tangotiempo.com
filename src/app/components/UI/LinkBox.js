'use client';
import Box from '@mui/material/Box';
import NextLink from 'next/link';

export default function LinkBox({ href, children, ...props }) {
  return <Box component={NextLink} href={href} {...props}>{children}</Box>;
}
