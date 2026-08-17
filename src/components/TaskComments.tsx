import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Loader2, Pencil, Trash2, MessageSquare } from "lucide-react";
import {
  getTaskComments,
  addComment,
  editComment,
  deleteComment,
  type CommentDto,
  type ErrorResponse,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

function getInitials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

interface TaskCommentsProps {
  taskId: string;
  /** Called after a comment is added or deleted so the parent can refresh the board count. */
  onCommentsChanged?: () => void;
}

export function TaskComments({ taskId, onCommentsChanged }: TaskCommentsProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const [comments, setComments] = useState<CommentDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [newBody, setNewBody] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getTaskComments(taskId);
      setComments(data);
    } catch (err) {
      const apiErr = err as ErrorResponse;
      toast({
        variant: "destructive",
        title: "Failed to load comments",
        description: apiErr.message || "Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, [taskId, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async () => {
    const body = newBody.trim();
    if (!body) return;
    setSubmitting(true);
    try {
      const created = await addComment(taskId, body);
      setComments((prev) => [...prev, created]);
      setNewBody("");
      onCommentsChanged?.();
    } catch (err) {
      const apiErr = err as ErrorResponse;
      toast({
        variant: "destructive",
        title: "Failed to add comment",
        description: apiErr.message || "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (comment: CommentDto) => {
    setEditingId(comment.id);
    setEditBody(comment.body);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditBody("");
  };

  const handleSaveEdit = async (commentId: string) => {
    const body = editBody.trim();
    if (!body) return;
    setSavingEdit(true);
    try {
      const updated = await editComment(taskId, commentId, body);
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
      cancelEdit();
    } catch (err) {
      const apiErr = err as ErrorResponse;
      toast({
        variant: "destructive",
        title: "Failed to update comment",
        description: apiErr.message || "Please try again.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    setDeletingId(commentId);
    try {
      await deleteComment(taskId, commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onCommentsChanged?.();
    } catch (err) {
      const apiErr = err as ErrorResponse;
      toast({
        variant: "destructive",
        title: "Failed to delete comment",
        description: apiErr.message || "Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="border-t pt-4">
      <div className="flex items-center gap-1.5 mb-3">
        <MessageSquare className="h-4 w-4 text-muted-foreground" />
        <p className="text-sm font-medium text-muted-foreground">
          Comments{comments.length > 0 ? ` (${comments.length})` : ""}
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">
              No comments yet. Start the discussion below.
            </p>
          ) : (
            comments.map((comment) => {
              const isOwn = user?.userId === comment.authorId;
              const isEditing = editingId === comment.id;
              return (
                <div key={comment.id} className="flex gap-2">
                  <Avatar className="h-6 w-6 shrink-0 mt-0.5">
                    <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                      {getInitials(comment.authorName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-sm font-medium">
                        {comment.authorName ?? "Unknown"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(comment.createdAtUtc).toLocaleString()}
                        {comment.updatedAtUtc ? " (edited)" : ""}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="mt-1 space-y-2">
                        <Textarea
                          value={editBody}
                          maxLength={2000}
                          onChange={(e) => setEditBody(e.target.value)}
                          className="min-h-[60px]"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleSaveEdit(comment.id)}
                            disabled={savingEdit || !editBody.trim()}
                          >
                            {savingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />}
                            Save
                          </Button>
                          <Button size="sm" variant="outline" onClick={cancelEdit} disabled={savingEdit}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm whitespace-pre-wrap break-words">{comment.body}</p>
                    )}

                    {isOwn && !isEditing && (
                      <div className="flex gap-1 mt-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-1.5 text-xs text-muted-foreground gap-1"
                          onClick={() => startEdit(comment)}
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5 text-xs text-muted-foreground gap-1 hover:text-destructive"
                              disabled={deletingId === comment.id}
                            >
                              {deletingId === comment.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete comment</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure? This cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => handleDelete(comment.id)}
                                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <div className="mt-3 space-y-2">
        <Textarea
          placeholder="Write a comment…"
          value={newBody}
          maxLength={2000}
          onChange={(e) => setNewBody(e.target.value)}
          className="min-h-[60px]"
        />
        <div className="flex justify-end">
          <Button size="sm" onClick={handleAdd} disabled={submitting || !newBody.trim()}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
            Comment
          </Button>
        </div>
      </div>
    </div>
  );
}
