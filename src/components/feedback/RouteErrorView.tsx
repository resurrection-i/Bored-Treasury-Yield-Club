import {isRouteErrorResponse, useRouteError} from 'react-router-dom';
import {ErrorState} from './ErrorState';

export function RouteErrorView() {
  const error = useRouteError();

  if (isRouteErrorResponse(error)) {
    return (
      <div className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-20">
        <ErrorState title={`Route error ${error.status}`} message={error.statusText || 'The requested page could not be rendered.'} />
      </div>
    );
  }

  if (error instanceof Error) {
    return (
      <div className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-20">
        <ErrorState title="Unexpected route failure" message={error.message} />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl items-center px-6 py-20">
      <ErrorState title="Unexpected route failure" message="The current route could not be resolved." />
    </div>
  );
}
