import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { FirestoreErrorInfo } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreInfo: FirestoreErrorInfo | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      firestoreInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsed: FirestoreErrorInfo | null = null;
    try {
      const candidate = JSON.parse(error.message) as FirestoreErrorInfo;
      if (candidate && typeof candidate === 'object' && 'operationType' in candidate) {
        parsed = candidate;
      }
    } catch {
      parsed = null;
    }

    return {
      hasError: true,
      errorMessage: parsed ? parsed.error : error.message || 'An unexpected error occurred.',
      firestoreInfo: parsed,
    };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuotaError = this.state.errorMessage.toLowerCase().includes('quota exceeded');
    const isPermissionError =
      this.state.errorMessage.toLowerCase().includes('permission') ||
      this.state.errorMessage.toLowerCase().includes('insufficient');

    return (
      <div className="min-h-screen w-full bg-[#F6F8F5] text-[#17231C] flex items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-rose-200 bg-white p-7 shadow-sm space-y-4">
          <div className="flex items-center gap-3 text-rose-700">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-slate-900">
                {isQuotaError
                  ? 'Daily Database Limit Reached'
                  : isPermissionError
                  ? 'Cloud Permission Required'
                  : 'Something Went Wrong'}
              </h1>
              <p className="text-xs text-slate-500">
                The Elephant's Adventure · Cloud Sync Notice
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">
            {isQuotaError
              ? 'The free daily Firestore quota has been reached for today and will reset tomorrow at midnight Pacific. Local browser saving still works offline.'
              : isPermissionError
              ? 'Your Google account does not have permission for this action, or your session needs to be refreshed.'
              : 'The application encountered an unexpected issue while syncing data.'}
          </p>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono-num text-slate-600 break-words">
            {this.state.errorMessage}
            {this.state.firestoreInfo?.path ? ` (Path: ${this.state.firestoreInfo.path})` : ''}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '', firestoreInfo: null });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Continue Playing
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      </div>
    );
  }
}
