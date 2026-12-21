from django.urls import path
from .views import GlobalSearchView, RecentSearchView, RecentSearchDetailView

urlpatterns = [
    path('', GlobalSearchView.as_view(), name='global-search'),
    path('recent/', RecentSearchView.as_view(), name='recent-searches'),
    path('recent/<str:entry_id>/', RecentSearchDetailView.as_view(), name='recent-search-detail'),
]
