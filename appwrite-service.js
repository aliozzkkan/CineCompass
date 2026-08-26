const config = window.FILM_ONERI_APPWRITE_CONFIG || {};
const sdk = window.Appwrite;

const endpoint = String(config.endpoint || '').trim();
const projectId = String(config.projectId || '').trim();
const configured = Boolean(
    sdk &&
    endpoint &&
    projectId &&
    !endpoint.includes('YOUR_REGION') &&
    projectId !== 'YOUR_PROJECT_ID'
);

let account = null;

if (configured) {
    const client = new sdk.Client()
        .setEndpoint(endpoint)
        .setProject(projectId);
    account = new sdk.Account(client);
}

function requireAccount() {
    if (!configured || !account) {
        throw new Error('APPWRITE_NOT_CONFIGURED');
    }
    return account;
}

export function isAppwriteConfigured() {
    return configured;
}

export async function getCurrentAccount() {
    if (!configured) return null;
    try {
        return await account.get();
    } catch (error) {
        if (error?.code === 401) return null;
        throw error;
    }
}

export async function registerAccount({ name, email, password }) {
    const accountClient = requireAccount();
    await accountClient.create({
        userId: sdk.ID.unique(),
        email,
        password,
        name
    });
    await accountClient.createEmailPasswordSession({ email, password });
    return accountClient.get();
}

export async function sendEmailVerification(redirectUrl) {
    const accountClient = requireAccount();
    return accountClient.createEmailVerification({ url: redirectUrl });
}

export async function confirmEmailVerification({ userId, secret }) {
    const accountClient = requireAccount();
    return accountClient.updateEmailVerification({ userId, secret });
}

export async function loginAccount({ email, password }) {
    const accountClient = requireAccount();
    await accountClient.createEmailPasswordSession({ email, password });
    return accountClient.get();
}

export async function logoutAccount() {
    const accountClient = requireAccount();
    await accountClient.deleteSession({ sessionId: 'current' });
}
