import GuestLayout from '@/layouts/GuestLayout';
import { Button, Stack, Text, Title } from '@mantine/core';
import { IconLayoutDashboard, IconLogin, IconRefresh } from '@tabler/icons-react';
import classes from './css/Error.module.css';

const errors: Record<number, [string, string]> = {
  400: ['Invalid request', 'Check the address and try opening the page again.'],
  401: ['Sign-in required', 'Sign in with an account that has access to this page.'],
  403: ['Access denied', 'Ask a workspace administrator for access to this page.'],
  404: ['Page not found', 'This page may have moved, or the link may be out of date.'],
  405: ['Action unavailable', 'This page doesn’t support the action you requested.'],
  419: ['Page expired', 'Refresh the page to start a new session.'],
  429: ['Too many requests', 'Please wait a moment before trying again.'],
  500: ['Server error', 'Something went wrong on our end. Please try again in a moment.'],
  503: [
    'Service unavailable',
    'LaraCollab is temporarily unavailable. Please try again in a few minutes.',
  ],
};

export default function Error({ status, canRetry }: { status: number; canRetry: boolean }) {
  const [title, message] = errors[status] ?? [
    'Something went wrong',
    'We couldn’t complete your request. Please try again later.',
  ];

  const signIn = status === 401;
  const LinkIcon = signIn ? IconLogin : IconLayoutDashboard;

  return (
    <GuestLayout title={`${status} · ${title}`}>
      <Stack
        align='center'
        gap={0}
        ta='center'
      >
        <Landscape status={status} />
        <Title mt={28}>{title}</Title>
        <Text
          c='dimmed'
          mt={10}
          maw={350}
          style={{ textWrap: 'balance' }}
        >
          {message}
        </Text>
        {canRetry ? (
          <Button
            mt={26}
            leftSection={<IconRefresh size={18} />}
            onClick={() => window.location.reload()}
          >
            Try again
          </Button>
        ) : (
          <Button
            mt={26}
            component='a'
            href={route(signIn ? 'auth.login.form' : 'dashboard')}
            leftSection={<LinkIcon size={18} />}
          >
            {signIn ? 'Sign in' : 'Go to dashboard'}
          </Button>
        )}
      </Stack>
    </GuestLayout>
  );
}

function Landscape({ status }: { status: number }) {
  return (
    <svg
      viewBox='0 0 400 180'
      width='100%'
      role='img'
      aria-label={`Error ${status}`}
      fill='currentColor'
    >
      <defs>
        <linearGradient
          id='sky'
          x2='0'
          y2='1'
        >
          <stop stopColor='var(--mantine-color-blue-4)' />
          <stop
            offset='1'
            stopColor='var(--mantine-color-blue-6)'
          />
        </linearGradient>
        <path
          id='pine'
          d='M0 0 5-10H3L7-18H5L9-28 13-18H11L15-10H13L18 0Z'
        />
      </defs>
      <text
        x='198'
        y='118'
        textAnchor='middle'
        fill='url(#sky)'
        className={classes.code}
      >
        {status}
      </text>
      <circle
        cx='350'
        cy='49'
        r='16'
        color='var(--mantine-color-yellow-4)'
      />
      <path
        d='M24 70h49a9 9 0 0 0-11-8 13 13 0 0 0-25 1 10 10 0 0 0-13 7ZM327 65h58a12 12 0 0 0-16-8 14 14 0 0 0-27 1 11 11 0 0 0-15 7Z'
        color='var(--accent-soft)'
      />
      <path
        d='M39 33q5 0 8 5 3-5 8-5m6-12q4 0 6 4 2-4 6-4'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        color='var(--accent)'
      />
      <g className={classes.peaks}>
        <path d='M24 129 68 79Q71 76 74 79L93 98 106 88 157 126 179 117 217 132 264 98 282 111 322 78Q325 75 328 78L378 134 200 166Z' />
        <path
          d='M71 77 56 101 68 96 75 102 81 97 93 98ZM325 76 303 108 319 99 326 104 333 98 351 101Z'
          opacity='.8'
          color='var(--mantine-color-white)'
        />
      </g>
      <path
        d='M21 130Q60 101 110 122T200 137Q258 112 290 121T373 136Q302 171 200 171T21 130Z'
        className={classes.valley}
      />
      <path
        d='M216 131C143 146 275 143 178 171Q200 172 226 171C286 145 161 147 216 131Z'
        color='var(--accent-soft)'
      />
      <g className={classes.hills}>
        <path d='M0 132Q60 117 115 144T193 172Q75 172 0 132ZM400 137Q354 114 287 145T224 172Q334 169 400 137Z' />
        <use
          href='#pine'
          transform='translate(38 131) scale(.7)'
        />
        <use
          href='#pine'
          x='49'
          y='132'
        />
        <use
          href='#pine'
          transform='translate(91 140) scale(.5)'
        />
        <use
          href='#pine'
          transform='translate(307 140) scale(.7)'
        />
        <use
          href='#pine'
          transform='translate(320 136) scale(1.3)'
        />
        <use
          href='#pine'
          transform='translate(340 133) scale(.8)'
        />
      </g>
    </svg>
  );
}
