/* Verificación y recuperación de contraseña con Firebase Authentication.
   api = { signIn, create, sendReset, signOut } */
const BAD_CRED = ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found', 'auth/invalid-login-credentials'];

export async function checkPassword(api, user, password, verifyHash) {
    let fb = null, error = null;
    try { fb = await api.signIn(user.email, password); } catch (e) { error = e; }

    // Cuenta ya enlazada: solo vale la clave de Firebase (la vieja deja de servir)
    if (user.authLinked) {
        if (fb) return { ok: true };
        if (BAD_CRED.includes(error.code)) return { ok: false };
        throw error;
    }
    const hashOk = await verifyHash(user, password);
    // Sin enlazar: Firebase solo se acepta si además coincide la clave anterior o el correo está verificado
    if (fb && (hashOk || fb.emailVerified)) return { ok: true, link: true };
    if (!hashOk) return { ok: false };
    if (!fb) {
        try { await api.create(user.email, password); return { ok: true, link: true }; } catch (_) { /* se entra igual */ }
    }
    return { ok: true };
}

export async function requestReset(api, email, randomPassword) {
    try { await api.create(email, randomPassword); }
    catch (e) { if (e.code !== 'auth/email-already-in-use') throw e; }
    await api.sendReset(email);
    await api.signOut().catch(() => {});
}
