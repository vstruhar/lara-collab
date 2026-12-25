import type { Named } from '@/types';
import type { SuggestionOptions, SuggestionProps } from '@tiptap/suggestion';
import type { MentionHandle } from './MentionList';
import type { Instance } from 'tippy.js';
import { ReactRenderer } from '@tiptap/react';
import axios from 'axios';
import tippy from 'tippy.js';
import MentionList from './MentionList';

export default function suggestion(projectId: number, users?: Named[]) {
  let request: Promise<string[]> | undefined;

  function getNames() {
    if (users) return users.map(user => user.name);

    request ??= axios
      .get<{ mentionProjectUsers: string[] }>(route('dropdown.values'), {
        params: { projectId, mentionProjectUsers: true },
      })
      .then(({ data }) => data.mentionProjectUsers)
      .catch(error => {
        request = undefined;
        console.error('Failed to fetch users for mention feature', error);
        return [];
      });
    return request;
  }

  return {
    render,
    async items({ query }: { query: string }) {
      const names = await getNames();
      return names.filter(name => name.toLowerCase().startsWith(query.toLowerCase())).slice(0, 7);
    },
  };
}

function render(): ReturnType<NonNullable<SuggestionOptions<string, { id: string }>['render']>> {
  let component: ReactRenderer<MentionHandle, SuggestionProps<string, { id: string }>>;
  let popup: Instance[];

  return {
    onStart: props => {
      component = new ReactRenderer(MentionList, {
        props,
        editor: props.editor,
      });

      if (!props.clientRect) {
        return;
      }

      popup = tippy('body', {
        getReferenceClientRect: () => props.clientRect?.() ?? new DOMRect(),
        appendTo: () => document.body,
        content: component.element,
        showOnCreate: true,
        interactive: true,
        trigger: 'manual',
        placement: 'bottom-start',
      });
    },

    onUpdate(props) {
      component.updateProps(props);

      if (!props.clientRect) {
        return;
      }

      popup?.[0]?.setProps({
        getReferenceClientRect: () => props.clientRect?.() ?? new DOMRect(),
      });
    },

    onKeyDown(props) {
      if (props.event.key === 'Escape') {
        popup?.[0]?.hide();

        return true;
      }

      return component.ref?.onKeyDown(props) ?? false;
    },

    onExit() {
      if (popup?.[0]?.popperInstance) popup?.[0]?.destroy();
      component.destroy();
    },
  };
}
