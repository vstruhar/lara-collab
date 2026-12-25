import type { FormDataConvertible } from '@inertiajs/core';
import { router } from '@inertiajs/react';
import omit from 'lodash/omit';
import pick from 'lodash/pick';
import queryString from 'query-string';

export const redirectTo = (routeName: string, params: object | number | string = {}) => {
  router.get(route(routeName, params));
};

export const redirectToUrl = (url: string) => {
  router.get(url);
};

export const currentUrl = () => {
  return location.origin + location.pathname;
};

export const currentUrlParams = (search = location.search) => {
  return queryString.parse(search, {
    arrayFormat: 'index',
    parseBooleans: true,
    parseNumbers: true,
  });
};

export const reloadWithQuery = (
  query: Record<string, FormDataConvertible>,
  keepPrevious = false
) => {
  router.get(currentUrl(), keepPrevious ? { ...currentUrlParams(), ...query } : { ...query }, {
    preserveState: true,
    preserveScroll: true,
    replace: true,
  });
};

export const reloadWithoutQueryParams = ({
  exclude,
  keep,
}: {
  exclude?: string[];
  keep?: string[];
}) => {
  let params = currentUrlParams();

  if (exclude) {
    params = omit(currentUrlParams(), exclude);
  } else if (keep) {
    params = pick(currentUrlParams(), keep);
  }

  router.get(currentUrl(), params, {
    preserveState: true,
    preserveScroll: true,
    replace: true,
  });
};

export const replaceUrlWithoutReload = (url: string) => {
  window.history.replaceState({}, '', url + location.search);
};

export const openInNewTab = (routeName: string, params: object | number | string = {}) => {
  window.open(route(routeName, params));
};
