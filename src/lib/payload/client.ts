const payloadApiUrl = (process.env.PAYLOAD_API_URL ?? import.meta.env.PAYLOAD_API_URL)?.replace(/\/+$/, '');

if (!payloadApiUrl) {
	throw new Error('PAYLOAD_API_URL is required to read content from Payload CMS.');
}

const isExhibitionsPreview = process.env.VERCEL_ENV === 'preview' &&
	process.env.VERCEL_GIT_COMMIT_REF === 'feature/exhibitions';
const cmsPreviewOrigin = 'https://findwhy-payload-cms-git-feature-ex-2bbc65-huangshan22s-projects.vercel.app';

export const payloadFetch = async <T>(path: string): Promise<T> => {
	const normalizedPath = path.startsWith('/') ? path : `/${path}`;
	const requestUrl = `${payloadApiUrl}${normalizedPath}`;
	let requestOptions: RequestInit | undefined;

	if (isExhibitionsPreview) {
		const target = new URL(requestUrl);
		if (target.origin !== cmsPreviewOrigin || target.username || target.password) {
			throw new Error('Unexpected CMS origin for Exhibitions Preview.');
		}

		const { getVercelOidcToken } = await import('@vercel/oidc');
		let token: string;
		try {
			token = await getVercelOidcToken();
		} catch {
			throw new Error('CMS Preview OIDC token is unavailable.');
		}
		if (!token) throw new Error('CMS Preview OIDC token is unavailable.');

		requestOptions = {
			headers: { 'x-vercel-trusted-oidc-idp-token': token },
			redirect: 'error',
		};
	}

	const response = await fetch(requestUrl, requestOptions);

	if (!response.ok) {
		throw new Error(`Payload API request failed (${response.status}): ${normalizedPath}`);
	}

	if (isExhibitionsPreview) {
		const contentType = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? '';
		if (contentType !== 'application/json' && !contentType.endsWith('+json')) {
			const finalUrl = response.url ? new URL(response.url) : undefined;
			const vercelLogin = finalUrl?.origin === 'https://vercel.com' && finalUrl.pathname === '/login';
			throw new Error(
				`Payload Preview returned non-JSON (status=${response.status}, redirected=${response.redirected}, vercelLogin=${vercelLogin}): ${normalizedPath.split('?')[0]}`,
			);
		}
	}

	return response.json() as Promise<T>;
};

export const resolvePayloadMediaUrl = (value: string) => {
	if (/^https?:\/\//i.test(value)) return value;

	const normalizedPath = value.startsWith('/') ? value : `/${value}`;
	return `${payloadApiUrl}${normalizedPath}`;
};
