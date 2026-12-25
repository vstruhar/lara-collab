import Card from '@/components/Card';
import Layout from '@/layouts/MainLayout';
import { router } from '@inertiajs/react';
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Checkbox,
  Code,
  CopyButton,
  Divider,
  Group,
  Modal,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconCheck, IconCopy, IconKey, IconPlus } from '@tabler/icons-react';
import axios from 'axios';
import dayjs from 'dayjs';
import { useState } from 'react';

type Connection = { id: number; name: string; writable: boolean; last_used_at: string | null };

function Copy({ value, label }: { value: string; label: string }) {
  return (
    <CopyButton value={value}>
      {({ copied, copy }) => (
        <Tooltip label={copied ? 'Copied' : label}>
          <ActionIcon
            variant='default'
            size='lg'
            aria-label={copied ? 'Copied' : label}
            onClick={copy}
          >
            {copied ? <IconCheck size={17} /> : <IconCopy size={17} />}
          </ActionIcon>
        </Tooltip>
      )}
    </CopyButton>
  );
}

function Instructions({ endpoint }: { endpoint: string }) {
  const [client, setClient] = useState('Codex');
  const [legacy, setLegacy] = useState(false);
  const clients: Record<string, { hint: React.ReactNode; code: string }> = {
    Codex: {
      hint: 'Add this section to ~/.codex/config.toml.',
      code:
        '[mcp_servers.collab]\nurl = ' +
        JSON.stringify(endpoint) +
        '\nbearer_token_env_var = "COLLAB_MCP_TOKEN"',
    },
    'Claude Code': {
      hint: 'Run this command in your terminal to add a personal connection.',
      code:
        "claude mcp add-json --scope user collab '" +
        JSON.stringify({
          type: 'http',
          url: endpoint,
          headers: { Authorization: 'Bearer ${COLLAB_MCP_TOKEN}' },
        }) +
        "'",
    },
    Cursor: legacy
      ? {
          hint: (
            <>
              <Anchor
                href={route('account.mcp.adapter')}
                download='mcp-stdio.mjs'
                size='sm'
              >
                Download the Node.js adapter
              </Anchor>{' '}
              and save your token in a separate, private file. Use Node.js 20 or newer. Replace both
              paths below with absolute paths on your machine and merge the entry into
              ~/.cursor/mcp.json.
            </>
          ),
          code: JSON.stringify(
            {
              mcpServers: {
                collab: {
                  command: 'node',
                  args: ['/path/to/mcp-stdio.mjs', endpoint],
                  env: { COLLAB_MCP_TOKEN_FILE: '/path/to/private/token' },
                },
              },
            },
            null,
            2
          ),
        }
      : {
          hint: 'Merge this entry into ~/.cursor/mcp.json. Use a version with HTTP header support.',
          code: JSON.stringify(
            {
              mcpServers: {
                collab: {
                  url: endpoint,
                  headers: { Authorization: 'Bearer ${env:COLLAB_MCP_TOKEN}' },
                },
              },
            },
            null,
            2
          ),
        },
    Other: {
      hint: 'Select Streamable HTTP and configure this URL and authorization header in your client.',
      code: endpoint + '\nAuthorization: Bearer <your personal token>',
    },
  };
  const { hint, code } = clients[client];

  return (
    <Card p='lg'>
      <Title order={2}>Connect your agent</Title>
      <Tabs
        value={client}
        onChange={value => value && setClient(value)}
        mt='md'
      >
        <Tabs.List>
          {Object.keys(clients).map(name => (
            <Tabs.Tab
              key={name}
              value={name}
              px='xs'
            >
              {name}
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs>
      <Stack
        gap='sm'
        mt='md'
      >
        {client === 'Cursor' && (
          <Checkbox
            label='Use the adapter for older Cursor versions'
            checked={legacy}
            onChange={event => setLegacy(event.currentTarget.checked)}
          />
        )}
        <Text size='sm'>
          {client !== 'Other' && !(client === 'Cursor' && legacy) && (
            <>
              Set <Code>COLLAB_MCP_TOKEN</Code> in the environment that starts your agent.{' '}
            </>
          )}
          {hint}
        </Text>
        <Box pos='relative'>
          <Code
            block
            p='md'
            pr={54}
            style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
          >
            {code}
          </Code>
          <Box
            pos='absolute'
            top={8}
            right={8}
          >
            <Copy
              value={code}
              label='Copy configuration'
            />
          </Box>
        </Box>
        <Text
          size='sm'
          c='dimmed'
        >
          Restart your agent and ask “Which projects can I access?” Keep tokens out of chats and
          shared files. If access fails, check the server URL and token. To replace a token, create
          a new one, update the agent, then revoke the old one.
        </Text>
      </Stack>
    </Card>
  );
}

export default function McpConnections({
  connections,
  endpoint,
}: {
  connections: Connection[];
  endpoint: string;
}) {
  const [dialog, setDialog] = useState<Partial<Connection> | null>(null);
  const [name, setName] = useState('');
  const [mode, setMode] = useState('read');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const revoke = dialog?.id;
  function close() {
    setSecret('');
    setName('');
    setMode('read');
    setError('');
    setDialog(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (revoke) {
        await axios.delete(route('account.mcp.destroy', revoke));
        close();
      } else {
        const { data } = await axios.post<{ token: string }>(route('account.mcp.store'), {
          name,
          mode,
        });
        setSecret(data.token);
      }
      router.reload({ only: ['connections'] });
    } catch (err) {
      setError(
        (axios.isAxiosError(err) && err.response?.data?.message) ||
          'Unable to update this connection. Refresh and try again.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack
      maw={820}
      mx='auto'
      gap='lg'
    >
      <Group justify='space-between'>
        <Title order={1}>MCP connections</Title>
        <Button
          leftSection={<IconPlus size={17} />}
          onClick={() => setDialog({})}
        >
          New token
        </Button>
      </Group>
      <Card>
        <Stack
          gap='xs'
          p='lg'
        >
          <Title order={2}>Personal access tokens</Title>
          <Text
            size='sm'
            c='dimmed'
          >
            Each agent can access all your current and future projects within your permissions.
            Revoking its token disconnects it immediately.
          </Text>
        </Stack>
        {!connections.length && (
          <Group
            px='lg'
            pb='lg'
            gap='sm'
          >
            <IconKey size={20} />
            <Text size='sm'>Create a token for each agent you want to connect.</Text>
          </Group>
        )}
        {connections.map(connection => (
          <Box key={connection.id}>
            <Divider />
            <Group
              justify='space-between'
              px='lg'
              py='md'
            >
              <Box
                flex={1}
                miw={130}
              >
                <Group gap='xs'>
                  <Text
                    fw={600}
                    size='sm'
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {connection.name}
                  </Text>
                  <Badge
                    variant='light'
                    color={connection.writable ? 'blue' : 'gray'}
                  >
                    {connection.writable ? 'Read & write' : 'Read only'}
                  </Badge>
                </Group>
                <Text
                  size='xs'
                  c='dimmed'
                  mt={4}
                >
                  {connection.last_used_at
                    ? 'Last used ' + dayjs(connection.last_used_at).format('MMM D, YYYY · HH:mm')
                    : 'Never used'}
                </Text>
              </Box>
              <Button
                variant='subtle'
                color='red'
                size='xs'
                onClick={() => setDialog(connection)}
              >
                Revoke
              </Button>
            </Group>
          </Box>
        ))}
      </Card>
      <Instructions endpoint={endpoint} />
      <Modal
        opened={!!dialog}
        onClose={() => {
          if (!busy) close();
        }}
        title={revoke ? 'Revoke token' : secret ? 'Copy your token' : 'New personal access token'}
        centered
      >
        {secret ? (
          <Stack>
            <Text size='sm'>Save this token now. You won’t be able to view it again.</Text>
            <Group
              gap='xs'
              wrap='nowrap'
            >
              <TextInput
                aria-label='Personal access token'
                value={secret}
                readOnly
                onFocus={event => event.target.select()}
                flex={1}
                miw={0}
              />
              <Copy
                value={secret}
                label='Copy token'
              />
            </Group>
            <Button
              onClick={close}
              ml='auto'
            >
              Done
            </Button>
          </Stack>
        ) : (
          <form onSubmit={submit}>
            <Stack>
              {revoke ? (
                <Text
                  size='sm'
                  style={{ overflowWrap: 'anywhere' }}
                >
                  Revoke “{dialog?.name}”? This agent will need a new token to reconnect.
                </Text>
              ) : (
                <>
                  <TextInput
                    label='Connection name'
                    placeholder='Codex on my laptop'
                    maxLength={80}
                    required
                    data-autofocus
                    value={name}
                    onChange={e => setName(e.currentTarget.value)}
                  />
                  <Select
                    label='Access'
                    value={mode}
                    onChange={value => value && setMode(value)}
                    allowDeselect={false}
                    data={[
                      { value: 'read', label: 'Read only' },
                      { value: 'write', label: 'Read & write' },
                    ]}
                  />
                  <Text
                    size='sm'
                    c='dimmed'
                  >
                    {mode === 'read'
                      ? 'The agent can read tasks, subtasks, discussions, and files across your projects.'
                      : 'The agent can take task actions your account allows, including completing or archiving tasks, changing visibility and billing, and deleting subtasks, files or time logs. Changes apply immediately and appear in task history under your name via MCP.'}
                  </Text>
                </>
              )}
              {error && (
                <Alert
                  color='red'
                  role='alert'
                >
                  {error}
                </Alert>
              )}
              <Group justify='flex-end'>
                <Button
                  variant='default'
                  disabled={busy}
                  onClick={close}
                >
                  Cancel
                </Button>
                <Button
                  type='submit'
                  color={revoke ? 'red' : 'blue'}
                  loading={busy}
                >
                  {revoke ? 'Revoke token' : 'Create token'}
                </Button>
              </Group>
            </Stack>
          </form>
        )}
      </Modal>
    </Stack>
  );
}

McpConnections.layout = (page: React.ReactNode) => <Layout title='MCP connections'>{page}</Layout>;
