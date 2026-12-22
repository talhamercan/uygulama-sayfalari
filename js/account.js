// Public page: sign in and delete the account (Google Play asks for this URL), reset a password,
// set the first password after an invitation, and land here from the confirmation e-mail.
import { card, confirmDialog, download, field, form, h, say } from "./dom.js";

const TEXT = {
  tr: {
    title: "Hesabım",
    intro: "Aboneliklerim, Fiş Kasam, Alışkanlığım ve Evrakım uygulamalarının ortak üyelik hesabı. Buradan hesabınızı ve verilerinizi silebilirsiniz; uygulamayı yüklemeniz gerekmez.",
    what: "Silinenler: hesap (e-posta, parola), dört uygulamanın da sunucudaki yedekleri, hediye Pro kayıtları ve destek notları. Kalanlar: kimliğinizle bağı kesilmiş satın alma kayıtları (muhasebe için) ve yalnız hesap numaranızı içeren işlem kaydı. Telefonunuzdaki veriler silinmez. Mağaza satın almanız App Store / Google Play hesabınızda kalır.",
    signIn: "Giriş yap", email: "E-posta", password: "Parola", wrong: "E-posta veya parola hatalı.",
    forgot: "Parolamı unuttum / davet kodum var", send: "Kod gönder", sent: "Hesap varsa e-postanıza bir kod gönderildi.",
    code: "E-postadaki kod", kind: "Kod türü", recovery: "Parola sıfırlama", invite: "Davet", newPassword: "Yeni parola (en az 8 karakter)",
    setPassword: "Parolayı kaydet", saved: "Parolanız kaydedildi.", bad: "Kod geçersiz veya süresi dolmuş.",
    signedIn: "Giriş yapılan hesap", export: "Verilerimi indir", remove: "Hesabımı sil",
    removeTitle: "Hesap kalıcı olarak silinsin mi?", removeBody: "Hesap dört uygulamada ortaktır; dördünün de yedeği silinir. Bu işlem geri alınamaz.", type: "Onaylamak için e-posta adresinizi yazın",
    mismatch: "E-posta eşleşmiyor.", removed: "Hesabınız silindi.", signOut: "Çıkış", cancel: "Vazgeç",
    lastOwner: "Bu hesap panelin tek yöneticisi. Önce başka bir Owner ekleyin.", failed: "İşlem yapılamadı. Daha sonra tekrar deneyin.",
    back: "Girişe dön", confirmed: "E-posta adresiniz doğrulandı. Uygulamaya dönüp giriş yapabilirsiniz.", usedLink: "Bu bağlantı daha önce kullanılmış veya süresi dolmuş. Adresiniz büyük olasılıkla doğrulandı: uygulamada giriş yapmayı deneyin.", weak: "Parola kabul edilmedi. Daha uzun bir parola deneyin.",
    twoStep: "İki adımlı doğrulama", twoStepCode: "Doğrulama uygulamasındaki kod", verify: "Doğrula",
  },
  en: {
    title: "My account",
    intro: "The shared account of the Aboneliklerim (Subscriptions), Fiş Kasam (Warranty Box), Alışkanlığım (My Habits) and Evrakım (My Papers) apps. You can delete your account and its data here without installing an app.",
    what: "Deleted: the account (e-mail, password), the server backups of all four apps, complimentary Pro records and support notes. Kept: purchase records no longer linked to you (for accounting) and an activity log holding only your account number. Data on your phone is not touched. Your store purchase stays with your App Store / Google Play account.",
    signIn: "Sign in", email: "E-mail", password: "Password", wrong: "Wrong e-mail or password.",
    forgot: "Forgot password / I have an invitation code", send: "Send code", sent: "If the account exists, a code was e-mailed to you.",
    code: "Code from the e-mail", kind: "Code type", recovery: "Password reset", invite: "Invitation", newPassword: "New password (at least 8 characters)",
    setPassword: "Save password", saved: "Your password is saved.", bad: "The code is wrong or has expired.",
    signedIn: "Signed in as", export: "Download my data", remove: "Delete my account",
    removeTitle: "Delete the account permanently?", removeBody: "The account is shared by the four apps; the backups of all four are deleted. This cannot be undone.", type: "Type your e-mail address to confirm",
    mismatch: "The e-mail does not match.", removed: "Your account is deleted.", signOut: "Sign out", cancel: "Cancel",
    lastOwner: "This is the only admin of the panel. Add another owner first.", failed: "That did not work. Please try again later.",
    back: "Back to sign in", confirmed: "Your e-mail address is confirmed. Go back to the app and sign in.", usedLink: "This link was already used or has expired. Your address is most likely confirmed: try signing in in the app.", weak: "The password was not accepted. Try a longer one.",
    twoStep: "Two-step verification", twoStepCode: "Code from your authenticator app", verify: "Verify",
  },
};
let lang = navigator.language.startsWith("tr") ? "tr" : "en";
const t = (key) => TEXT[lang][key];

const config = window.PANEL_CONFIG;
const root = document.querySelector("#app");
// Invitation and recovery links arrive with the session in the address.
const fromLink = /type=(invite|recovery)/.test(location.hash);
const deadLink = location.hash.includes("error_code=");
const signedUp = /type=signup/.test(location.hash);
const sb = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
  auth: { storage: window.sessionStorage, detectSessionInUrl: true, flowType: "implicit" },
});

function show(...children) {
  document.documentElement.lang = lang;
  root.replaceChildren(h("main", { class: "narrow" },
    h("div", { class: "row" },
      h("button", { onclick: () => (lang = "tr", start()) }, "Türkçe"),
      h("button", { onclick: () => (lang = "en", start()) }, "English")),
    h("h1", {}, t("title")),
    ...children));
}

const passwordField = () => field(t("newPassword"), { name: "password", type: "password", required: true, minlength: 8, autocomplete: "new-password" });

/** An account with two-step verification must enter its code before changing the password. */
async function secondStep() {
  const answer = await confirmDialog({
    title: t("twoStep"), action: t("verify"),
    fields: [field(t("twoStepCode"), { name: "code", inputmode: "numeric", required: true, autocomplete: "one-time-code" })],
  });
  const factors = await sb.auth.mfa.listFactors();
  const factor = factors.data?.totp.find((f) => f.status === "verified");
  if (!answer || !factor) return false;
  return !(await sb.auth.mfa.challengeAndVerify({ factorId: factor.id, code: answer.code.trim() })).error;
}

async function savePassword(password) {
  let { error } = await sb.auth.updateUser({ password });
  if (error?.code === "insufficient_aal" && await secondStep()) ({ error } = await sb.auth.updateUser({ password }));
  if (error) throw new Error(t("weak"));
  await account();
  say(t("saved"));
}

function signIn() {
  show(
    h("p", {}, t("intro")),
    card(t("signIn"), form(
      [
        field(t("email"), { name: "email", type: "email", required: true, autocomplete: "username" }),
        field(t("password"), { name: "password", type: "password", required: true, autocomplete: "current-password" }),
      ],
      t("signIn"),
      async ({ email, password }) => {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw new Error(t("wrong"));
        await account();
      },
    ), h("p", {}, h("button", { onclick: forgot }, t("forgot")))),
    h("p", { class: "muted" }, t("what")),
  );
}

function forgot() {
  const email = field(t("email"), { name: "email", type: "email", required: true, autocomplete: "username" });
  show(card(t("forgot"),
    form([email], t("send"), async ({ email }) => {
      await sb.auth.resetPasswordForEmail(email);
      say(t("sent")); // The same answer whether or not the address is registered.
    }),
    form(
      [
        field(t("kind"), { tag: "select", name: "type", options: [["recovery", t("recovery")], ["invite", t("invite")]] }),
        field(t("code"), { name: "token", required: true, inputmode: "numeric", autocomplete: "one-time-code" }),
        passwordField(),
      ],
      t("setPassword"),
      async ({ type, token, password }) => {
        const address = email.querySelector("input").value.trim();
        const { error } = await sb.auth.verifyOtp({ email: address, token: token.trim(), type });
        if (error) throw new Error(t("bad"));
        await savePassword(password);
      },
    ),
    h("button", { onclick: signIn }, t("back"))));
}

function newPassword() {
  show(card(t("setPassword"), form([passwordField()], t("setPassword"), ({ password }) => savePassword(password))));
}

async function invoke(action) {
  const { data, error } = await sb.functions.invoke("account", { body: { action } });
  if (!error) return data;
  const code = await error.context?.json?.().then((b) => b.error).catch(() => null);
  throw new Error(code === "last_owner" ? t("lastOwner") : t("failed"));
}

async function account() {
  const { data } = await sb.auth.getUser();
  if (!data.user) return signIn();
  const email = data.user.email;
  const attempt = (work) => () => work().catch((e) => say(e.message, "error"));
  show(
    card(t("signedIn"),
      h("p", {}, email),
      h("div", { class: "row" },
        h("button", { onclick: attempt(async () => download("hesabim.json", await invoke("export"))) }, t("export")),
        h("button", { onclick: async () => (await sb.auth.signOut(), signIn()) }, t("signOut")))),
    card(t("remove"),
      h("p", {}, t("what")),
      h("button", {
        class: "danger",
        onclick: attempt(async () => {
          const answer = await confirmDialog({
            title: t("removeTitle"), changes: t("removeBody"), action: t("remove"), danger: true,
            fields: [field(t("type"), { name: "email", required: true, autocomplete: "off" })],
          });
          if (!answer) return;
          if (answer.email.trim().toLowerCase() !== email.toLowerCase()) throw new Error(t("mismatch"));
          await invoke("delete");
          await sb.auth.signOut({ scope: "local" });
          show(card(null, h("p", { class: "notice" }, t("removed"))));
        }),
      }, t("remove"))),
  );
}

async function start() {
  const { data } = await sb.auth.getSession();
  if (!data.session) return signIn();
  if (fromLink && !start.linkHandled) {
    start.linkHandled = true;
    return newPassword();
  }
  await account();
}

await start();
if (signedUp) say(t("confirmed"));
if (deadLink) say(t("usedLink"), "error");
