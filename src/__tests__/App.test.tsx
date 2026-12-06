import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';

describe('Share Square QR Studio integration', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders live QR SVG on initial load with Share Square preset and scan-ready badge', () => {
    render(<App />);
    const svg = screen
      .getByTestId('qr-svg-container')
      .querySelector('svg');
    expect(svg).not.toBeNull();
    expect(screen.getByTestId('payload-readout')).toHaveTextContent(
      'https://example.com',
    );
    expect(
      screen.getByRole('button', { name: /share square/i }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/scan-ready/i)).toBeInTheDocument();
  });

  it('encodes Wi-Fi special characters and preserves drafts across tab switches', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /wi-fi/i }));
    const ssidInput = screen.getByLabelText(/network name \(ssid\)/i);
    const pwInput = screen.getByLabelText('Password');

    await user.type(ssidInput, 'Cafe;Guest');
    await user.type(pwInput, 'secret');

    expect(screen.getByTestId('payload-readout')).toHaveTextContent(
      'WIFI:T:WPA;S:Cafe\\;Guest;P:secret;H:false;;',
    );

    await user.click(screen.getByRole('tab', { name: /^url$/i }));
    expect(screen.getByTestId('payload-readout')).toHaveTextContent(
      'https://example.com',
    );

    await user.click(screen.getByRole('tab', { name: /wi-fi/i }));
    expect(screen.getByLabelText(/network name \(ssid\)/i)).toHaveValue(
      'Cafe;Guest',
    );
    expect(screen.getByLabelText('Password')).toHaveValue('secret');
  });

  it('shows checkerboard backdrop and check-scan warning on transparent background', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /^colors$/i }));
    await user.click(
      screen.getByRole('switch', { name: /transparent background/i }),
    );

    expect(screen.getByTestId('qr-stage')).toHaveClass('qr-checkerboard');
    expect(screen.getByText(/check scan/i)).toBeInTheDocument();
  });

  it('surfaces low-contrast Won’t scan warning while keeping exports active, and pauses export when input invalid', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: /^colors$/i }));
    const gradientSwitch = screen.getByRole('switch', {
      name: /linear gradient foreground/i,
    });
    if (gradientSwitch.getAttribute('aria-checked') === 'true') {
      await user.click(gradientSwitch);
    }

    const fgInput = screen.getByLabelText(/^foreground$/i);
    await user.clear(fgInput);
    await user.type(fgInput, '#E5E7EB');

    expect(screen.getByText(/won't scan/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download svg/i })).toBeEnabled();

    const urlInput = screen.getByLabelText(/website url or domain/i);
    await user.clear(urlInput);

    expect(screen.getByRole('alert')).toHaveTextContent(/enter a url/i);
    expect(
      screen.getByRole('button', { name: /download svg/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /download png/i }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /copy image/i }),
    ).toBeDisabled();
  });

  it('saves exports to History and restores state on Reset + Undo toast', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-download'),
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);

    const urlInput = screen.getByLabelText(/website url or domain/i);
    await user.clear(urlInput);
    await user.type(urlInput, 'codeboxstudios.dev');

    await user.click(screen.getByRole('button', { name: /download svg/i }));

    await user.click(screen.getByRole('button', { name: /history/i }));
    expect(
      await screen.findByText('codeboxstudios.dev'),
    ).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(
      screen.getByRole('button', { name: /reset studio to defaults/i }),
    );
    expect(urlInput).toHaveValue('https://example.com');

    const undoBtn = await screen.findByRole('button', { name: /undo/i });
    await user.click(undoBtn);
    await waitFor(() => {
      expect(screen.getByLabelText(/website url or domain/i)).toHaveValue(
        'codeboxstudios.dev',
      );
    });
  });

  it('uses zero native <select> elements and zero native title attributes on buttons', () => {
    const { container } = render(<App />);
    expect(container.querySelectorAll('select')).toHaveLength(0);
    const buttonsWithTitle = Array.from(
      container.querySelectorAll('button'),
    ).filter((btn) => btn.hasAttribute('title'));
    expect(buttonsWithTitle).toHaveLength(0);
  });
});
