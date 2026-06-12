import React, { useMemo } from 'react';
import { toast as hotToast } from 'react-hot-toast';
import { CustomToast } from '../components/CustomToast'; // adjust path if needed

/**
 * Normalise the (descriptionOrOptions, options) arguments used throughout
 * the public API methods.
 *
 * Callers sometimes pass an options object as the second argument
 * (react-hot-toast style: toast.success('msg', { duration: 1500 })).
 * If we let that reach <CustomToast> as `description`, React crashes because
 * it can't render a plain object as a child.  This helper detects that
 * pattern and routes the value to the right slot.
 */
const normaliseArgs = (descriptionOrOptions, options) => {
  if (
    descriptionOrOptions !== null &&
    typeof descriptionOrOptions === 'object' &&
    !Array.isArray(descriptionOrOptions)
  ) {
    // Second arg is an options object, not a description string
    return { description: '', options: descriptionOrOptions };
  }
  return { description: descriptionOrOptions ?? '', options: options ?? {} };
};

export const useToast = () => {

  /* ── helpers ─────────────────────────────────────────────────────── */

  const show = (type, title, description, duration, options = {}) =>
    hotToast.custom(
      (t) => (
        <CustomToast
          t={t}
          title={title}
          description={description}
          type={type}
          duration={duration}
        />
      ),
      {
        duration,
        position: 'bottom-right',
        ...options,
      }
    );

  /* ── public API ──────────────────────────────────────────────────── */

  /**
   * @param {string} title
   * @param {string|object} [descriptionOrOptions]  string description OR react-hot-toast options object
   * @param {object} [options]  react-hot-toast options (when description is a string)
   */
  const success = (title, descriptionOrOptions = '', options = {}) => {
    const n = normaliseArgs(descriptionOrOptions, options);
    return show('success', title, n.description, 4000, n.options);
  };

  /**
   * @param {string} title
   * @param {string|object} [descriptionOrOptions]
   * @param {object} [options]
   */
  const error = (title, descriptionOrOptions = '', options = {}) => {
    const n = normaliseArgs(descriptionOrOptions, options);
    return show('error', title, n.description, 5000, n.options);
  };

  /**
   * @param {string} title
   * @param {string|object} [descriptionOrOptions]
   * @param {object} [options]
   */
  const info = (title, descriptionOrOptions = '', options = {}) => {
    const n = normaliseArgs(descriptionOrOptions, options);
    return show('info', title, n.description, 4000, n.options);
  };

  /**
   * @param {string} title
   * @param {string|object} [descriptionOrOptions]
   * @param {object} [options]
   */
  const warning = (title, descriptionOrOptions = '', options = {}) => {
    const n = normaliseArgs(descriptionOrOptions, options);
    return show('warning', title, n.description, 4000, n.options);
  };

  /**
   * Shows a persistent loading toast.
   * @param {string} title
   * @param {string|object} [descriptionOrOptions]
   * @param {object} [options]
   * @returns {string} toastId — pass to dismiss() when done
   */
  const loading = (title, descriptionOrOptions = '', options = {}) => {
    const n = normaliseArgs(descriptionOrOptions, options);
    return show('loading', title, n.description, Infinity, n.options);
  };

  /**
   * Dismiss one or all toasts.
   * @param {string} [toastId]
   */
  const dismiss = (toastId) => {
    toastId ? hotToast.dismiss(toastId) : hotToast.dismiss();
  };

  /**
   * Promise-based toast: shows loading → success or error automatically.
   *
   * @param {Promise}  promise
   * @param {{ loading, success, error }} messages
   *   Each value can be a string title, or { title, description }.
   * @param {object} [options]
   */
  const promise = async (promiseArg, messages, options = {}) => {
    const loadingMsg = messages.loading || 'Loading…';
    const loadingId  = loading(
      typeof loadingMsg === 'string' ? loadingMsg : loadingMsg.title,
      typeof loadingMsg === 'object' ? loadingMsg.description : '',
      { id: 'promise-toast', ...options }
    );

    try {
      const result = await promiseArg;
      dismiss(loadingId);
      const successMsg = messages.success || 'Success!';
      success(
        typeof successMsg === 'string' ? successMsg : successMsg.title,
        typeof successMsg === 'object' ? successMsg.description : '',
        { id: 'promise-toast', ...options }
      );
      return result;
    } catch (err) {
      dismiss(loadingId);
      const errorMsg = messages.error || 'Something went wrong';
      error(
        typeof errorMsg === 'string' ? errorMsg : errorMsg.title,
        typeof errorMsg === 'object' ? errorMsg.description : '',
        { id: 'promise-toast', ...options }
      );
      throw err;
    }
  };

  // Wrap in useMemo with empty deps so the returned object is a stable
  // reference across renders. All inner functions call hotToast directly and
  // close over no React state, so empty deps is safe.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => ({ success, error, info, warning, loading, dismiss, promise }), []);
};