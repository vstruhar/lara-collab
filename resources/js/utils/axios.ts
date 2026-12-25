import type { AxiosProgressEvent } from 'axios';
import nProgress from 'nprogress';

export const onUploadProgress = (progressEvent: AxiosProgressEvent) => {
  if (progressEvent.progress == null) return;
  nProgress.set(progressEvent.progress);

  if (progressEvent.progress === 1) {
    nProgress.done();
  }
};
