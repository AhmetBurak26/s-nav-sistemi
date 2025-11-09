import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.utils import timezone
from .models import ExamSession


class ExamConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope['url_route']['kwargs']['session_id']
        self.room_group_name = f'exam_{self.session_id}'
        
        # Oturum kontrolü
        session = await self.get_session()
        if not session:
            await self.close()
            return
        
        # Room grubuna katıl
        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        
        await self.accept()
        
        # İlk kalan süreyi gönder
        remaining = await self.get_remaining_time()
        await self.send(text_data=json.dumps({
            'type': 'timer_update',
            'remaining_time': remaining
        }))
    
    async def disconnect(self, close_code):
        # Room grubundan çık
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )
    
    async def receive(self, text_data):
        data = json.loads(text_data)
        message_type = data.get('type')
        
        if message_type == 'get_timer':
            remaining = await self.get_remaining_time()
            await self.send(text_data=json.dumps({
                'type': 'timer_update',
                'remaining_time': remaining
            }))
    
    async def timer_update(self, event):
        """Timer güncellemesi gönder"""
        await self.send(text_data=json.dumps(event))
    
    @database_sync_to_async
    def get_session(self):
        try:
            return ExamSession.objects.get(id=self.session_id)
        except ExamSession.DoesNotExist:
            return None
    
    @database_sync_to_async
    def get_remaining_time(self):
        try:
            session = ExamSession.objects.get(id=self.session_id)
            return session.calculate_remaining_time()
        except ExamSession.DoesNotExist:
            return 0

