const config = window.CINECOMPASS_APPWRITE_CONFIG || window.FILM_ONERI_APPWRITE_CONFIG || {};
const sdk = window.Appwrite;

const endpoint = String(config.endpoint || '').trim();
const projectId = String(config.projectId || '').trim();
const databaseId = String(config.databaseId || 'filmoneri-db').trim();
const userStatesTableId = String(config.userStatesTableId || 'user_statesuser_states').trim();
const commentsTableId = String(config.commentsTableId || 'comments').trim();
const configured = Boolean(
    sdk &&
    endpoint &&
    projectId &&
    !endpoint.includes('YOUR_REGION') &&
    projectId !== 'YOUR_PROJECT_ID'
);

let account = null;
let tablesDB = null;

if (configured) {
    const client = new sdk.Client()
        .setEndpoint(endpoint)
        .setProject(projectId);
    account = new sdk.Account(client);
    tablesDB = new sdk.TablesDB(client);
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

export function isAppwriteDatabaseConfigured() {
    return Boolean(configured && tablesDB && databaseId && userStatesTableId && commentsTableId);
}

function requireTablesDB() {
    if (!isAppwriteDatabaseConfigured()) throw new Error('APPWRITE_DATABASE_NOT_CONFIGURED');
    return tablesDB;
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

export async function loadUserState(userId) {
    const database = requireTablesDB();
    try {
        const row = await database.getRow({
            databaseId,
            tableId: userStatesTableId,
            rowId: userId
        });
        return JSON.parse(row.data || '{}');
    } catch (error) {
        if (error?.code === 404) return null;
        throw error;
    }
}

export async function saveUserState(userId, state) {
    const database = requireTablesDB();
    return database.upsertRow({
        databaseId,
        tableId: userStatesTableId,
        rowId: userId,
        data: { data: JSON.stringify(state) },
        permissions: [
            sdk.Permission.read(sdk.Role.user(userId)),
            sdk.Permission.update(sdk.Role.user(userId)),
            sdk.Permission.delete(sdk.Role.user(userId))
        ]
    });
}

export async function listMovieComments(movieId) {
    const database = requireTablesDB();
    const result = await database.listRows({
        databaseId,
        tableId: commentsTableId,
        queries: [
            sdk.Query.equal('movieId', [Number(movieId)]),
            sdk.Query.orderDesc('$createdAt'),
            sdk.Query.limit(50)
        ]
    });
    return result.rows || [];
}

export async function createMovieComment({ movieId, author, text, userId }) {
    const database = requireTablesDB();
    return database.createRow({
        databaseId,
        tableId: commentsTableId,
        rowId: sdk.ID.unique(),
        data: { movieId: Number(movieId), author, text },
        permissions: [
            sdk.Permission.read(sdk.Role.any()),
            sdk.Permission.update(sdk.Role.user(userId)),
            sdk.Permission.delete(sdk.Role.user(userId))
        ]
    });
}
