from django.urls import path
from . import views

urlpatterns = [
    path('conversations/', views.ConversationListView.as_view(), name='conversation-list'),
    path('conversations/create/', views.ConversationCreateView.as_view(), name='conversation-create'),
    path('conversations/<int:pk>/', views.ConversationDetailView.as_view(), name='conversation-detail'),
    path('conversations/<int:conversation_id>/messages/', views.MessageListView.as_view(), name='message-list'),
    path('conversations/<int:conversation_id>/messages/send/', views.SendMessageView.as_view(), name='send-message'),
    path('conversations/<int:conversation_id>/messages/<int:message_id>/', views.MessageDeleteView.as_view(), name='message-delete'),
    path('messages/<int:message_id>/read/', views.MarkMessageAsReadView.as_view(), name='mark-message-read'),
]