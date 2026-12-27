import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ToastService } from '../../../core/notifications/toast-service';
import { agent, createFakeChat, customer, FakeChat } from '../../../core/chat/testing/chat-fakes';
import { Composer } from './composer';

const LIMIT = 10;

interface Rendered {
  readonly fixture: ComponentFixture<Composer>;
  readonly chat: FakeChat;
  readonly textarea: HTMLTextAreaElement;
  readonly element: HTMLElement;
}

async function render(viewer = customer, maxLength: number | null = LIMIT): Promise<Rendered> {
  const chat = createFakeChat(viewer);
  chat.realtime.sendText.mockReturnValue(new Promise(() => undefined));
  const fixture = TestBed.createComponent(Composer);
  fixture.componentRef.setInput('store', chat.store);
  fixture.componentRef.setInput('maxLength', maxLength);
  fixture.componentRef.setInput('maxFileSizeMb', 1);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  return { fixture, chat, element, textarea: element.querySelector('textarea')! };
}

async function type(rendered: Rendered, text: string): Promise<void> {
  rendered.textarea.value = text;
  rendered.textarea.dispatchEvent(new Event('input'));
  await rendered.fixture.whenStable();
}

function pressEnter(rendered: Rendered, shiftKey = false): void {
  rendered.textarea.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', shiftKey }));
}

function actionButton(rendered: Rendered): HTMLButtonElement {
  return rendered.element.querySelector<HTMLButtonElement>('button[aria-label="Send message"]')!;
}

describe('Composer', () => {
  it('counts characters against the customer’s limit', async () => {
    const rendered = await render();

    await type(rendered, 'Hello');

    expect(rendered.element.textContent).toContain(`5/${LIMIT}`);
  });

  it('blocks sending above the limit, by button and by Enter', async () => {
    const rendered = await render();

    await type(rendered, 'x'.repeat(LIMIT + 1));
    pressEnter(rendered);
    actionButton(rendered).click();

    expect(actionButton(rendered).getAttribute('aria-disabled')).toBe('true');
    expect(rendered.textarea.getAttribute('aria-invalid')).toBe('true');
    expect(rendered.chat.realtime.sendText).not.toHaveBeenCalled();
  });

  it('sends the trimmed text on Enter and clears the draft', async () => {
    const rendered = await render();

    await type(rendered, '  Hi  ');
    pressEnter(rendered);
    await rendered.fixture.whenStable();

    expect(rendered.chat.realtime.sendText).toHaveBeenCalledWith(
      expect.objectContaining({ text: 'Hi' }),
    );
    expect(rendered.chat.store.draft()).toBe('');
  });

  it('keeps Shift+Enter for a new line', async () => {
    const rendered = await render();

    await type(rendered, 'Line one');
    pressEnter(rendered, true);

    expect(rendered.chat.realtime.sendText).not.toHaveBeenCalled();
  });

  it('refuses files the server would refuse and says why', async () => {
    const rendered = await render();
    const toasts = TestBed.inject(ToastService);

    rendered.fixture.componentInstance.addFiles([new File(['MZ'], 'setup.exe')]);
    await rendered.fixture.whenStable();

    expect(toasts.toasts()[0]).toMatchObject({ tone: 'danger', title: "setup.exe can't be sent" });
    expect(rendered.element.querySelector('[aria-label="Files to send"]')).toBeNull();
  });

  it('shows agents the counter only near the storage limit', async () => {
    const rendered = await render(agent, null);

    await type(rendered, 'A short reply');
    expect(rendered.element.querySelector('lc-char-counter')).toBeNull();

    await type(rendered, 'x'.repeat(3_500));
    expect(rendered.element.textContent).toContain('3500/4000');
  });
});
