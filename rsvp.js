// Set this to the deployed Google Apps Script /exec URL before publishing.
const RSVP_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbxwBRH5xMMta2IcEd9LqAYho5yloO7wc06kGgqGde2NtbXVI3LZxpIrzVr0CU03sAVZ/exec";

(() => {
  const form = document.getElementById('rsvp-form');
  const family = form.elements.namedItem('family');
  const phone = form.elements.namedItem('phone');
  const submit = document.getElementById('rsvp-submit');
  const status = document.getElementById('rsvp-status');
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(RSVP_ENDPOINT);
  let pending = false;
  let saved = false;
  let lastPayload = '';
  let requestId = '';

  function digits(value) {
    return value.replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 1776))
      .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 1632));
  }

  function attendance() {
    return form.querySelector('input[name="attendance"]:checked').value;
  }

  function showStatus(message, state) {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = false;
  }

  [family, phone].forEach(input => {
    input.addEventListener('input', () => input.setCustomValidity(''));
  });
  submit.disabled = !configured;
  if (!configured) {
    showStatus('ثبت پاسخ به‌زودی فعال می‌شود.', 'pending');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!configured || pending || saved) return;

    const normalizedPhone = digits(phone.value).replace(/[\s()\-]/g, '');
    family.setCustomValidity(family.value.trim() ? '' : 'لطفاً نام و نام خانوادگی را وارد کنید.');
    phone.setCustomValidity(/^\+?\d{7,15}$/.test(normalizedPhone) ? '' : 'لطفاً شمارهٔ تماس معتبر وارد کنید.');
    if (!form.reportValidity()) return;

    const payload = {
      family: family.value.trim(),
      phone: normalizedPhone,
      attendance: attendance(),
      // The deployed endpoint requires this legacy field; count only the respondent.
      guests: attendance() === 'yes' ? 1 : 0
    };
    const serialized = JSON.stringify(payload);
    // Reuse the ID on retry if a response was saved but its confirmation was lost.
    if (serialized !== lastPayload) {
      lastPayload = serialized;
      requestId = crypto.randomUUID();
    }
    pending = true;
    form.setAttribute('aria-busy', 'true');
    form.querySelectorAll('input, button').forEach(input => { input.disabled = true; });
    submit.textContent = 'در حال ثبت…';
    showStatus('لطفاً کمی صبر کنید…', 'pending');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      // A plain-text POST avoids the preflight unsupported by Apps Script.
      const response = await fetch(RSVP_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify({ ...payload, requestId }),
        redirect: 'follow',
        credentials: 'omit',
        signal: controller.signal
      });
      if (!response.ok) throw new Error('RSVP request failed');
      const result = await response.json();
      if (result.ok !== true || result.requestId !== requestId) {
        throw new Error('RSVP was not confirmed');
      }
      saved = true;
      submit.textContent = 'پاسخ ثبت شد';
      showStatus('سپاس از شما؛ پاسخ‌تان با موفقیت ثبت شد.', 'success');
    } catch (error) {
      console.warn('RSVP confirmation failed.', error.name);
      showStatus('ثبت پاسخ تأیید نشد. لطفاً اتصال اینترنت را بررسی کنید و دوباره بزنید.', 'error');
    } finally {
      clearTimeout(timeout);
      pending = false;
      form.removeAttribute('aria-busy');
      if (!saved) {
        form.querySelectorAll('input, button').forEach(input => { input.disabled = false; });
        submit.textContent = 'ثبت پاسخ';
      }
    }
  });
})();
