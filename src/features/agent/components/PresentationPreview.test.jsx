import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import zh from '@/locales/zh';
import PresentationPreview from './PresentationPreview';
const locale=createInstance();
await locale.use(initReactI18next).init({lng:'zh',resources:{zh:{translation:zh}},interpolation:{escapeValue:false}});
const view=props=><I18nextProvider i18n={locale}><PresentationPreview {...props}/></I18nextProvider>;

describe('complete preview images',()=>{
 it('keeps the image hidden until browser decoding finishes and resets on a new URL',async()=>{
  const rendered=render(view({src:'https://files.test/1.png',alt:'Slide'}));
  const image=screen.getByAltText('Slide');
  expect(image).toHaveClass('invisible');
  let complete; image.decode=vi.fn(()=>new Promise(resolve=>{complete=resolve;}));
  fireEvent.load(image);
  expect(image).toHaveClass('invisible');
  await act(async()=>complete());
  expect(image).toHaveClass('visible');
  rendered.rerender(view({src:'https://files.test/2.png',alt:'Slide'}));
  expect(screen.getByAltText('Slide')).toHaveClass('invisible');
  expect(screen.getByText('正在准备完整预览…')).toBeInTheDocument();
 });
 it('shows a loading placeholder without saved text and reports broken image loads',async()=>{
  const rendered=render(view({alt:'Slide'}));
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
  expect(screen.getByText('正在准备完整预览…')).toBeInTheDocument();
  rendered.rerender(view({src:'https://files.test/bad.png',alt:'Slide'}));
  fireEvent.error(screen.getByAltText('Slide'));
  await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('预览图片加载失败'));
  expect(screen.getByAltText('Slide')).toHaveClass('invisible');
 });
});
