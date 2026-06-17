from django.urls import path
from . import views

urlpatterns = [
    path('', views.home),
    path('sensor/', views.add_sensor),
    path('register/', views.register),
    path('login/', views.login),
    path('detect-disease/', views.detect_disease),
    path('recommend-crop/', views.recommend_crop),
    path('dashboard-stats/', views.dashboard_stats),
    path('admin-stats/', views.admin_stats),
    path('manage-farmers/<str:email>/', views.delete_farmer),
    path('manage-farmers/<str:email>/toggle-block/', views.toggle_block_farmer),
    path('forgot-password/', views.forgot_password_view),
    path('verify-otp/', views.verify_otp_view),
    path('reset-password/', views.reset_password_view),
]
