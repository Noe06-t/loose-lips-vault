import { useCallback, useEffect, useState } from 'react';
import type {
  CategoriesResponse,
  CategoryOption,
  CreateSubmissionRejectionReason,
  CreateSubmissionRequest,
  CreateSubmissionResponse,
} from '../../shared/api.ts';

type CategoriesState = {
  loading: boolean;
  error: boolean;
  categories: CategoryOption[];
};

export const useCategories = () => {
  const [state, setState] = useState<CategoriesState>({
    loading: true,
    error: false,
    categories: [],
  });

  const fetchCategories = useCallback(async () => {
    try {
      const res = await fetch('/api/categories');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: CategoriesResponse = await res.json();
      setState({ loading: false, error: false, categories: data.categories });
    } catch (err) {
      console.error('Failed to load categories', err);
      setState({ loading: false, error: true, categories: [] });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    void fetchCategories();
  }, [fetchCategories]);

  return state;
};

export type SubmitOutcome =
  | { status: 'queued' }
  | { status: 'rejected'; reason: CreateSubmissionRejectionReason }
  | { status: 'error' };

export const useSubmitVault = () => {
  const [submitting, setSubmitting] = useState(false);

  const submit = useCallback(async (request: CreateSubmissionRequest): Promise<SubmitOutcome> => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: CreateSubmissionResponse = await res.json();
      return data;
    } catch (err) {
      console.error('Failed to submit the vault', err);
      return { status: 'error' };
    } finally {
      setSubmitting(false);
    }
  }, []);

  return { submitting, submit };
};
