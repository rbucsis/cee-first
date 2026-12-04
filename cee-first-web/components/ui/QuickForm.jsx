import Button from '@/components/ui/Button'

export default function QuickForm({
    title = "Form",
    onCancel = null,
    onSave = null,
    onDelete = null,
    children
}) {
    if ((!onCancel) && (!onConfirm)) {
        throw new Error("'onCancel' or 'onSave' event required.")
    }

    return (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg max-w-md w-full p-6 shadow-xl">
                <h3 className="text-lg font-bold text-main mb-4">{title}</h3>
                <form onSubmit={onSave} className="space-y-4">
                    {children}
                    <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                    {onDelete && (<Button
                        type="button"
                        variant='danger'
                        onClick={() => onDelete()}
                    >
                        Delete
                    </Button>)}
                    {onCancel && (<Button
                        type="button"
                        variant='outline'
                        onClick={() => onCancel()}
                    >
                        Cancel
                    </Button>)}
                    {onSave && (<Button
                        type="submit"
                    >
                        Save
                    </Button>)}
                    </div>
                </form>
            </div>
        </div>
    )
}