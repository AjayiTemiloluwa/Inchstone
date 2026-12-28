'use client'

import React, { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react'
import { X } from 'lucide-react'
import { useDialog } from './useDialog'

type ToastType = 'success' | 'error' | 'info'

interface Toast {
    id: string
    message: string
    type: ToastType
}

interface ToastContextType {
    showToast: (message: string, type?: ToastType) => void
    confirm: (message: string) => Promise<boolean>
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function useToast() {
    const context = useContext(ToastContext)
    if (!context) throw new Error('useToast must be used within ToastProvider')
    return context
}

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([])
    const [confirmState, setConfirmState] = useState<{ message: string, resolve: (val: boolean) => void } | null>(null)

    const showToast = useCallback((message: string, type: ToastType = 'info') => {
        const id = Math.random().toString(36).substring(2, 9)
        setToasts(prev => [...prev.filter(t => t.message !== message).slice(-2), { id, message, type }])
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id))
        }, type === 'error' ? 6000 : 3000)
    }, [])

    const confirm = useCallback((message: string): Promise<boolean> => {
        return new Promise((resolve) => {
            setConfirmState({ message, resolve })
        })
    }, [])

    const handleConfirmClose = (result: boolean) => {
        if (confirmState) {
            confirmState.resolve(result)
            setConfirmState(null)
        }
    }

    const dismissConfirm = () => handleConfirmClose(false)
    const confirmRef = useDialog<HTMLDivElement>(confirmState !== null, dismissConfirm)
    const cancelRef = useRef<HTMLButtonElement>(null)

    // Safe action gets focus first
    useEffect(() => {
        if (confirmState) cancelRef.current?.focus({ preventScroll: true })
    }, [confirmState])

    return (
        <ToastContext.Provider value={{ showToast, confirm }}>
            {children}

            {/* Toasts overlay */}
            <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-[130] flex flex-col items-center gap-2 pointer-events-none lg:inset-x-auto lg:right-6 lg:bottom-6 lg:items-end">
                {toasts.map(t => (
                    <div key={t.id} className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl border bg-dialog py-1.5 pl-4 pr-1.5 text-parchment shadow-[0_12px_36px_rgb(var(--shadow-rgb)/0.28)] animate-slideUp lg:w-auto lg:min-w-[280px] ${t.type === 'error' ? 'border-ember/40' : 'border-parchment/10'}`}>
                        <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${t.type === 'error' ? 'bg-ember' : t.type === 'success' ? 'bg-moss' : 'bg-parchment/40'}`} />
                        <span className="min-w-0 flex-1 text-sm font-medium">{t.message}</span>
                        <button type="button" aria-label="Dismiss" onClick={() => setToasts(prev => prev.filter(toast => toast.id !== t.id))} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-parchment/60 transition-colors hover:text-parchment pointer-fine:h-9 pointer-fine:w-9">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>

            {/* Confirm Modal */}
            {confirmState && (
                <div className="fixed inset-0 z-[125] flex items-end sm:items-center justify-center bg-black/60 animate-fadeIn" onClick={dismissConfirm}>
                    <div ref={confirmRef} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message" tabIndex={-1} onClick={e => e.stopPropagation()} className="sheet-in w-full max-w-md rounded-t-3xl border border-parchment/10 bg-dialog p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-parchment shadow-2xl outline-none sm:mx-4 sm:max-w-sm sm:rounded-2xl sm:pb-6" data-lenis-prevent>
                        <h3 id="confirm-title" className="mb-2 text-lg font-bold">Are you sure?</h3>
                        <p id="confirm-message" className="mb-6 text-body text-parchment/70">{confirmState.message}</p>
                        <div className="grid grid-cols-2 gap-3">
                            <button ref={cancelRef} onClick={() => handleConfirmClose(false)} className="min-h-11 rounded-xl border border-parchment/15 px-4 text-sm font-semibold text-parchment transition-colors hover:bg-parchment/[0.05]">Cancel</button>
                            <button onClick={() => handleConfirmClose(true)} className="min-h-11 rounded-xl bg-gold px-4 text-sm font-semibold text-ink transition-colors hover:bg-gold-glow">Confirm</button>
                        </div>
                    </div>
                </div>
            )}
        </ToastContext.Provider>
    )
}
