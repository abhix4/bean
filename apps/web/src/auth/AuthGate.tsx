import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Leaf, ArrowRight } from 'lucide-react';
import beanIsometric from '../assets/Bean-Isometric.mp4';
import beanIsometricPoster from '../assets/bean-isometric-poster.webp';
import { auth } from './firebase';

function friendlyError(error: unknown) {
  if (!(error instanceof FirebaseError)) return 'Unable to connect. Please try again.';
  switch (error.code) {
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Check your connection and try again.';
    case 'auth/operation-not-allowed':
      return 'Enable the selected sign-in provider in Firebase Console → Authentication.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in was cancelled. You can try again.';
    case 'auth/popup-blocked':
      return 'Allow pop-ups for this site, then try Continue with Google again.';
    case 'auth/unauthorized-domain':
      return 'Add this site’s domain to Firebase Authentication’s authorized domains.';
    case 'auth/account-exists-with-different-credential':
      return 'This account uses another sign-in method. Contact support to resolve the account conflict.';
    default:
      return 'Unable to sign in with Google. Please try again.';
  }
}

function WelcomeIllustration() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const updatePlayback = () => {
      if (motion.matches) {
        video.pause();
        return;
      }
      void video.play().catch(() => {
        // The poster remains available if autoplay is blocked.
      });
    };

    updatePlayback();
    motion.addEventListener('change', updatePlayback);
    return () => motion.removeEventListener('change', updatePlayback);
  }, []);

  return (
    <video
      ref={videoRef}
      className="stitch-auth-video"
      src={beanIsometric}
      poster={beanIsometricPoster}
      preload="none"
      muted
      playsInline
      aria-hidden="true"
    />
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!auth);
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (next) => {
      setUser(next);
      setReady(true);
      setError('');
    });
    return unsubscribe;
  }, []);
  if (!ready)
    return (
      <div
        data-testid="mobile-app"
        className={`
  kidney-app kidney-auth max-w-[430px] [margin:auto] relative overflow-x-clip w-full
`}
      >
        <p>Opening your space…</p>
      </div>
    );
  if (user || demo) return <div key={user?.uid ?? 'demo'}>{children}</div>;
  return (
    <div
      data-testid="mobile-app"
      className={`
  kidney-app kidney-auth max-w-[430px] [margin:auto] relative overflow-x-clip w-full
`}
    >
      <div className="stitch-auth-identity">
        <WelcomeIllustration />
        <h1>Bean</h1>
        <p>Calm kidney care, all in one.</p>
      </div>
      <div className="stitch-auth-actions">
        <button
          type="button"
          className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait w-full min-h-[48px] flex items-center justify-center
  gap-[12px] bg-white [border:1px_solid_#dfe5d8] rounded-[10px] text-[#303e36]
  text-[length:var(--type-label)] font-[500] [&:disabled]:[cursor:not-allowed]
`}
          disabled={busy || !auth}
          onClick={async () => {
            if (!auth) return;
            setBusy(true);
            setError('');
            const provider = new GoogleAuthProvider();
            provider.setCustomParameters({ prompt: 'select_account' });
            try {
              // Open directly from the click so browsers preserve user activation.
              // Firebase queues sign-in behind its configured persistence setup.
              await signInWithPopup(auth, provider);
            } catch (err) {
              setError(friendlyError(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
            <path
              fill="#4285F4"
              d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.9h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15.1Z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.9-3.6-11.5-8.4H5.7v5.3A20.4 20.4 0 0 0 24 44Z"
            />
            <path
              fill="#FBBC05"
              d="M12.5 27.5a12.3 12.3 0 0 1 0-7V15.2H5.7a20.4 20.4 0 0 0 0 17.6Z"
            />
            <path
              fill="#EA4335"
              d="M24 12.1c3 0 5.6 1 7.7 3l5.8-5.8A19.6 19.6 0 0 0 24 4 20.4 20.4 0 0 0 5.7 15.2l6.8 5.3c1.6-4.8 6.2-8.4 11.5-8.4Z"
            />
          </svg>
          Continue with Google
        </button>
      </div>
      {error && (
        <p
          className={`
  [padding:14px] bg-[#f9eae3] text-[#a26e55] text-[length:var(--type-label)] rounded-[10px]
  [margin:15px_0] leading-[1.6] [&_button]:block
  [&_button]:[text-decoration:underline] [&_button]:mt-[8px]
`}
          role="alert"
        >
          {error}
        </p>
      )}
      {!auth && (
        <details
          className={`stitch-auth-setup
  [border-top:1px_solid_#e3e9da] mt-[30px] pt-[26px] text-[#819176]
  [&_h3]:text-[length:var(--type-label)] [&_h3]:[margin:12px_0] [&_p]:text-[length:var(--type-label)] [&_p]:leading-[1.8]
  [&_p]:mb-[15px]
`}
        >
          <summary>Development sign-in setup</summary>
          <h3>Connect your Firebase project</h3>
          <p>
            Enable Google in Firebase Authentication, then add your web app’s public
            configuration to apps/web/.env.local. Set FIREBASE_PROJECT_ID on the API and
            restart pnpm dev. See README.md for the steps.
          </p>
        </details>
      )}
      {!auth && import.meta.env.DEV && (
        <button
          className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center gap-[4px] text-[length:var(--type-label)] text-[#7a8c6f]
  [padding:5px_0]
`}
          onClick={() => setDemo(true)}
        >
          Explore the synthetic demo <ArrowRight size={14} />
        </button>
      )}
      <p className="flex gap-[5px] justify-center mt-[27px] text-[length:var(--type-label)] text-[#a7ae9b]">
        <Leaf size={12} />
        Private by default · AI extractions wait for your review.
      </p>
    </div>
  );
}
export function SignOutButton({ showEmail = true }: { showEmail?: boolean } = {}) {
  const [error, setError] = useState('');
  if (!auth?.currentUser) return null;
  return (
    <div
      className={`
  [padding:0_0_20px] flex flex-wrap items-center justify-between gap-[12px]
  [&_span]:text-[length:var(--type-label)] [&_span]:text-[#7b8975] [&_span]:[overflow-wrap:anywhere]
`}
    >
      {showEmail && <span>{auth.currentUser.email}</span>}
      <button
        className={`
  cursor-pointer touch-manipulation outline-offset-4 disabled:opacity-[0.45]
  disabled:cursor-wait flex items-center gap-[4px] text-[length:var(--type-label)] text-[#7a8c6f]
  [padding:5px_0]
`}
        onClick={async () => {
          try {
            await signOut(auth!);
          } catch {
            setError('Unable to sign out. Please retry.');
          }
        }}
      >
        Sign out
      </button>
      {error && (
        <p
          role="alert"
          className={`
  [padding:14px] bg-[#f9eae3] text-[#a26e55] text-[length:var(--type-label)] rounded-[10px]
  [margin:15px_0] leading-[1.6] [&_button]:block
  [&_button]:[text-decoration:underline] [&_button]:mt-[8px]
`}
        >
          {error}
        </p>
      )}
    </div>
  );
}
