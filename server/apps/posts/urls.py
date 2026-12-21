from django.urls import path
from . import views

urlpatterns = [
    # Post endpoints
    path('', views.PostListView.as_view(), name='post-list'),
    path('<int:id>/', views.PostDetailView.as_view(), name='post-detail'),
    path('create/', views.PostCreateView.as_view(), name='post-create'),
    path('<int:post_id>/comments/', views.CommentListView.as_view(), name='comment-list'),
    path('<int:post_id>/comments/create/', views.CommentCreateView.as_view(), name='comment-create'),
    path('<int:post_id>/like/', views.LikeView.as_view(), name='post-like'),
]