from rest_framework import generics, permissions, status
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Post, Comment, Like
from .serializers import PostSerializer, CommentSerializer, LikeSerializer
from django.contrib.auth import get_user_model

User = get_user_model()


class PostListView(generics.ListAPIView):
    """
    List all posts with pagination.
    Supports filtering by author, post_type, and search.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = PostSerializer

    def get_queryset(self):
        queryset = Post.objects.all().select_related('author').prefetch_related('comments', 'post_likes')

        # Filter by author if provided
        author_id = self.request.query_params.get('author_id', None)
        if author_id is not None:
            queryset = queryset.filter(author_id=author_id)

        # Filter by post_type if provided
        post_type = self.request.query_params.get('post_type', None)
        if post_type is not None:
            queryset = queryset.filter(post_type=post_type)

        # Search in content if provided
        search = self.request.query_params.get('search', None)
        if search is not None:
            queryset = queryset.filter(content__icontains=search)

        return queryset.order_by('-created_at')


class PostDetailView(generics.RetrieveAPIView):
    """
    Retrieve a specific post.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = PostSerializer
    queryset = Post.objects.all().select_related('author').prefetch_related('comments', 'post_likes')
    lookup_field = 'id'


class PostCreateView(generics.CreateAPIView):
    """
    Create a new post.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = PostSerializer

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class CommentListView(generics.ListAPIView):
    """
    List all comments for a specific post with pagination.
    """
    permission_classes = (permissions.IsAuthenticatedOrReadOnly,)
    serializer_class = CommentSerializer

    def get_queryset(self):
        post_id = self.kwargs['post_id']
        post = get_object_or_404(Post, id=post_id)
        return Comment.objects.filter(post=post).select_related('author').order_by('created_at')


class CommentCreateView(generics.CreateAPIView):
    """
    Create a new comment on a post.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = CommentSerializer

    def perform_create(self, serializer):
        post_id = self.kwargs['post_id']
        post = get_object_or_404(Post, id=post_id)
        serializer.save(author=self.request.user, post=post)


class LikeView(generics.CreateAPIView):
    """
    Like or unlike a post.
    """
    permission_classes = (permissions.IsAuthenticated,)
    serializer_class = LikeSerializer
    http_method_names = ['post', 'delete']

    def create(self, request, *args, **kwargs):
        """Like a post"""
        post_id = self.kwargs['post_id']
        post = get_object_or_404(Post, id=post_id)
        user = request.user

        # Check if already liked
        like, created = Like.objects.get_or_create(post=post, user=user)

        if created:
            serializer = self.get_serializer(like)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        else:
            return Response({'message': 'Already liked'}, status=status.HTTP_200_OK)

    def delete(self, request, *args, **kwargs):
        """Unlike a post"""
        post_id = self.kwargs['post_id']
        post = get_object_or_404(Post, id=post_id)
        user = request.user

        try:
            like = Like.objects.get(post=post, user=user)
            like.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except Like.DoesNotExist:
            return Response({'error': 'Not liked'}, status=status.HTTP_400_BAD_REQUEST)