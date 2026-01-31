import requests
import sys
import json
from datetime import datetime

class MahjongAPITester:
    def __init__(self, base_url="https://quick-mahjong.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.room_code = None
        self.host_player_id = None
        self.guest_player_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if endpoint else f"{self.api_url}/"
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return success, response.json()
                except:
                    return success, response.text
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"Response: {response.json()}")
                except:
                    print(f"Response: {response.text}")

            return success, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_create_room(self):
        """Test room creation"""
        success, response = self.run_test(
            "Create Room",
            "POST",
            "rooms/create",
            200,
            data={
                "host_name": "TestHost",
                "variant": "simplified",
                "max_players": 4
            }
        )
        if success and 'room_code' in response and 'player_id' in response:
            self.room_code = response['room_code']
            self.host_player_id = response['player_id']
            print(f"   Room Code: {self.room_code}")
            print(f"   Host Player ID: {self.host_player_id}")
            return True
        return False

    def test_get_room_info(self):
        """Test getting room information"""
        if not self.room_code:
            print("❌ Skipped - No room code available")
            return False
            
        success, response = self.run_test(
            "Get Room Info",
            "GET",
            f"rooms/{self.room_code}",
            200
        )
        if success and response.get('exists'):
            print(f"   Variant: {response.get('variant')}")
            print(f"   Max Players: {response.get('max_players')}")
            print(f"   Current Players: {response.get('current_players')}")
            return True
        return False

    def test_join_room(self):
        """Test joining an existing room"""
        if not self.room_code:
            print("❌ Skipped - No room code available")
            return False
            
        success, response = self.run_test(
            "Join Room",
            "POST",
            "rooms/join",
            200,
            data={
                "room_code": self.room_code,
                "player_name": "TestGuest"
            }
        )
        if success and response.get('success') and 'player_id' in response:
            self.guest_player_id = response['player_id']
            print(f"   Guest Player ID: {self.guest_player_id}")
            return True
        return False

    def test_join_nonexistent_room(self):
        """Test joining a non-existent room"""
        success, response = self.run_test(
            "Join Non-existent Room",
            "POST",
            "rooms/join",
            200,
            data={
                "room_code": "FAKE99",
                "player_name": "TestUser"
            }
        )
        if success and not response.get('success'):
            print(f"   Expected error: {response.get('error')}")
            return True
        return False

    def test_create_room_variants(self):
        """Test creating rooms with different variants"""
        variants = ['riichi', 'hong_kong', 'american', 'simplified']
        all_passed = True
        
        for variant in variants:
            success, response = self.run_test(
                f"Create Room - {variant.title()} Variant",
                "POST",
                "rooms/create",
                200,
                data={
                    "host_name": f"Host_{variant}",
                    "variant": variant,
                    "max_players": 3
                }
            )
            if not success:
                all_passed = False
            elif 'room_code' in response:
                print(f"   Created room {response['room_code']} for {variant}")
        
        return all_passed

    def test_websocket_endpoint_exists(self):
        """Test if WebSocket endpoint is accessible (basic connectivity)"""
        # We can't easily test WebSocket in this simple test, but we can check if the endpoint exists
        # by trying to connect and seeing if we get the right error
        import socket
        try:
            # Extract host from base_url
            host = self.base_url.replace('https://', '').replace('http://', '')
            
            # Try to connect to see if server is running
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(5)
            result = sock.connect_ex((host, 443))  # HTTPS port
            sock.close()
            
            if result == 0:
                print("✅ WebSocket endpoint host is reachable")
                return True
            else:
                print("❌ WebSocket endpoint host is not reachable")
                return False
        except Exception as e:
            print(f"❌ WebSocket connectivity test failed: {e}")
            return False

def main():
    print("🎮 Starting Mahjong API Tests")
    print("=" * 50)
    
    tester = MahjongAPITester()
    
    # Run all tests
    tests = [
        tester.test_root_endpoint,
        tester.test_create_room,
        tester.test_get_room_info,
        tester.test_join_room,
        tester.test_join_nonexistent_room,
        tester.test_create_room_variants,
        tester.test_websocket_endpoint_exists
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {e}")
    
    # Print results
    print("\n" + "=" * 50)
    print(f"📊 Tests Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.room_code:
        print(f"🎯 Test Room Created: {tester.room_code}")
        print(f"🏠 Host Player ID: {tester.host_player_id}")
        if tester.guest_player_id:
            print(f"👤 Guest Player ID: {tester.guest_player_id}")
    
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    print(f"📈 Success Rate: {success_rate:.1f}%")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())