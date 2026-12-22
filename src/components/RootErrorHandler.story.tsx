import RootErrorHandler from './RootErrorHandler';

export const WithBasicError = (): React.ReactNode => <RootErrorHandler error={new Error('Something went wrong')} />;

export const WithAdditionalProperties = (): React.ReactNode => (
	<RootErrorHandler
		error={Object.assign(new Error('Database connection failed'), {
			code: 'DB_ERROR',
			statusCode: 500,
		})}
	/>
);
