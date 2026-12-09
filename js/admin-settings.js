export function maskEmail(email) {
  if (typeof email !== "string") {
    return "";
  }
  const at = email.indexOf("@");
  if (at <= 0 || email.indexOf("@", at + 1) !== -1) {
    return "";
  }
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const visible = local.length <= 1 ? "*" : `${local.charAt(0)}***`;
  return `${visible}@${domain}`;
}

export function validatePasswordChange(input) {
  const current = input && input.current;
  const next = input && input.next;
  const confirm = input && input.confirm;
  if (typeof current !== "string" || typeof next !== "string" || typeof confirm !== "string") {
    return { ok: false, message: "パスワードは文字で入力してください。" };
  }
  if (current === "" || next === "" || confirm === "") {
    return { ok: false, message: "現在のパスワードと新しいパスワードを入力してください。" };
  }
  if (next !== confirm) {
    return { ok: false, message: "新しいパスワードが一致しません。" };
  }
  if (!validAdminPassword(next)) {
    return { ok: false, message: "新しいパスワードは8文字以上200文字以下で、英大文字と数字を含めてください。" };
  }
  if (next === current) {
    return { ok: false, message: "新しいパスワードが現在と同じです。" };
  }
  return {
    ok: true,
    payload: {
      currentPassword: current,
      newPassword: next,
    },
  };
}

export function validatePinChange(input) {
  const next = input && input.next;
  const confirm = input && input.confirm;
  if (typeof next !== "string" || !/^\d{4}$/.test(next)) {
    return { ok: false, message: "作業者PINは4桁の数字です。" };
  }
  if (next !== confirm) {
    return { ok: false, message: "作業者PINが一致しません。" };
  }
  return { ok: true, payload: { newPin: next } };
}

function validAdminPassword(value) {
  return typeof value === "string" && value.length >= 8 && value.length <= 200 && /[A-Z]/.test(value) && /[0-9]/.test(value);
}

export function validateNewPassword(input) {
  const next = input && input.next;
  const confirm = input && input.confirm;
  if (!validAdminPassword(next)) {
    return { ok: false, message: "新しいパスワードは8文字以上200文字以下で、英大文字と数字を含めてください。" };
  }
  if (next !== confirm) {
    return { ok: false, message: "新しいパスワードが一致しません。" };
  }
  return { ok: true, value: next };
}
