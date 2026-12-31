import { data } from '../../api';
import { clearAccountStorage } from '../../auth/storage';

export async function deleteAccount() {
  if (
    !confirm(
      'Permanently delete your profile, records, conversations and original reports?',
    )
  )
    return;
  await data('profile', { method: 'DELETE' });
  clearAccountStorage();
  window.location.reload();
}
